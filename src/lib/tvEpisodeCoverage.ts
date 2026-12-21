import type { DownloadTorrentItem } from "@/lib/api";
import { getResultMirrors } from "@/lib/mirrorGrouping";
import {
  type QualityProfile,
  scoreResultForQualityProfile,
} from "@/lib/qualityProfiles";
import { parseReleaseTitle } from "@/lib/releaseParser";
import { getResultKey } from "@/lib/resultNormalizer";
import type { JackettSearchResult } from "@/types/search";

export type EpisodeCoverageStatus = "in_client" | "available" | "missing";

export interface EpisodeCoverageCell {
  episodeNumber: number;
  status: EpisodeCoverageStatus;
  releaseCount: number;
  resolutions: string[];
  bestResolution: string | null;
  bestMatchResult: JackettSearchResult | null;
}

export interface SeasonCoverageSummary {
  seasonNumber: number;
  isSpecials: boolean;
  maxEpisode: number;
  cells: EpisodeCoverageCell[];
  availableCount: number;
  inClientCount: number;
  missingCount: number;
  queueableMissingResults: JackettSearchResult[];
  seasonPacks: JackettSearchResult[];
  bestSeasonPackResolution: string | null;
  hasSeasonPackInClient: boolean;
}

export interface TvCoverageMatrixData {
  seasons: SeasonCoverageSummary[];
  totalSeasons: number;
}

const MAX_VALID_EPISODE_NUMBER = 150;
const RESOLUTION_RANK: Record<string, number> = {
  "2160p": 4,
  "1080p": 3,
  "720p": 2,
  "480p": 1,
};

function compareResolutionDesc(a: string, b: string): number {
  return (RESOLUTION_RANK[b] ?? 0) - (RESOLUTION_RANK[a] ?? 0);
}

interface MutableEpisodeBucket {
  releaseCount: number;
  resolutions: Set<string>;
  bestScore: number;
  bestMatchResult: JackettSearchResult | null;
}

interface MutableSeasonBucket {
  episodes: Map<number, MutableEpisodeBucket>;
  seasonPacks: Array<{ result: JackettSearchResult; score: number }>;
  packResolutions: Set<string>;
}

function collectInClientSet(
  liveQueueTorrents?: readonly DownloadTorrentItem[] | undefined,
  liveInfoHashes?: ReadonlySet<string> | undefined
) {
  const inClientHashes = new Set<string>();
  const inClientSeasonPacks = new Set<number>();
  const inClientEpisodes = new Set<string>();

  if (liveInfoHashes) {
    for (const hash of liveInfoHashes) {
      if (hash) inClientHashes.add(hash.trim().toLowerCase());
    }
  }

  if (liveQueueTorrents) {
    for (const torrent of liveQueueTorrents) {
      if (torrent.info_hash) {
        inClientHashes.add(torrent.info_hash.trim().toLowerCase());
      }
      const parsed = parseReleaseTitle(torrent.name);
      if (parsed.seasonNumber === null) continue;
      if (parsed.isSeasonPack) {
        inClientSeasonPacks.add(parsed.seasonNumber);
      }
      for (const ep of parsed.episodeNumbers) {
        if (ep > 0 && ep <= MAX_VALID_EPISODE_NUMBER) {
          inClientEpisodes.add(`${parsed.seasonNumber}:${ep}`);
        }
      }
    }
  }

  return { inClientHashes, inClientSeasonPacks, inClientEpisodes };
}

function resultMatchesInClientHash(
  result: JackettSearchResult,
  inClientHashes: ReadonlySet<string>
): boolean {
  if (inClientHashes.size === 0) return false;
  for (const mirror of getResultMirrors(result)) {
    const hash = mirror.InfoHash?.trim().toLowerCase();
    if (hash && inClientHashes.has(hash)) return true;
  }
  return false;
}

export function buildTvSeasonCoverage(
  results: readonly JackettSearchResult[],
  qualityProfile: QualityProfile,
  liveQueueTorrents?: readonly DownloadTorrentItem[] | undefined,
  liveInfoHashes?: ReadonlySet<string> | undefined
): TvCoverageMatrixData | null {
  if (results.length === 0) return null;

  const { inClientHashes, inClientSeasonPacks, inClientEpisodes } =
    collectInClientSet(liveQueueTorrents, liveInfoHashes);

  const seasonBuckets = new Map<number, MutableSeasonBucket>();

  const getOrCreateSeason = (seasonNumber: number): MutableSeasonBucket => {
    let bucket = seasonBuckets.get(seasonNumber);
    if (!bucket) {
      bucket = {
        episodes: new Map(),
        seasonPacks: [],
        packResolutions: new Set(),
      };
      seasonBuckets.set(seasonNumber, bucket);
    }
    return bucket;
  };

  for (const result of results) {
    const parsed = parseReleaseTitle(result.Title);
    if (parsed.seasonNumber === null) continue;

    const seasonNumber = parsed.seasonNumber;
    const bucket = getOrCreateSeason(seasonNumber);
    const score = scoreResultForQualityProfile(result, qualityProfile);
    const hashInClient = resultMatchesInClientHash(result, inClientHashes);

    if (parsed.isSeasonPack) {
      bucket.seasonPacks.push({ result, score });
      if (parsed.resolution) bucket.packResolutions.add(parsed.resolution);
      if (hashInClient) inClientSeasonPacks.add(seasonNumber);
      continue;
    }

    const validEpisodes = parsed.episodeNumbers.filter(
      (ep) => ep > 0 && ep <= MAX_VALID_EPISODE_NUMBER
    );
    if (validEpisodes.length === 0) continue;

    for (const ep of validEpisodes) {
      if (hashInClient) {
        inClientEpisodes.add(`${seasonNumber}:${ep}`);
      }
      let epBucket = bucket.episodes.get(ep);
      if (!epBucket) {
        epBucket = {
          releaseCount: 0,
          resolutions: new Set(),
          bestScore: -Infinity,
          bestMatchResult: null,
        };
        bucket.episodes.set(ep, epBucket);
      }
      epBucket.releaseCount += 1;
      if (parsed.resolution) epBucket.resolutions.add(parsed.resolution);
      if (score > epBucket.bestScore) {
        epBucket.bestScore = score;
        epBucket.bestMatchResult = result;
      }
    }
  }

  if (seasonBuckets.size === 0) return null;

  const regularSeasons: SeasonCoverageSummary[] = [];
  let specialsSeason: SeasonCoverageSummary | null = null;

  const sortedSeasonNumbers = Array.from(seasonBuckets.keys()).sort(
    (a, b) => a - b
  );

  for (const seasonNumber of sortedSeasonNumbers) {
    const bucket = seasonBuckets.get(seasonNumber)!;
    const isSpecials = seasonNumber === 0;
    const hasSeasonPackInClient = inClientSeasonPacks.has(seasonNumber);

    const episodeNumsFromResults = Array.from(bucket.episodes.keys());
    const episodeNumsFromClient: number[] = [];
    for (const key of inClientEpisodes) {
      const [sStr, eStr] = key.split(":");
      if (Number(sStr) === seasonNumber) {
        const epNum = Number(eStr);
        if (epNum > 0 && epNum <= MAX_VALID_EPISODE_NUMBER) {
          episodeNumsFromClient.push(epNum);
        }
      }
    }

    const allKnownEpisodes = [
      ...episodeNumsFromResults,
      ...episodeNumsFromClient,
    ];
    const maxEpisode =
      allKnownEpisodes.length > 0 ? Math.max(...allKnownEpisodes) : 0;

    if (maxEpisode === 0 && bucket.seasonPacks.length === 0) {
      continue;
    }

    const episodeRange: number[] = isSpecials
      ? Array.from(new Set(allKnownEpisodes)).sort((a, b) => a - b)
      : Array.from({ length: maxEpisode }, (_, idx) => idx + 1);

    const cells: EpisodeCoverageCell[] = [];
    let availableCount = 0;
    let inClientCount = 0;
    let missingCount = 0;
    const queueableSeenKeys = new Set<string>();
    const queueableMissingResults: JackettSearchResult[] = [];

    for (const epNum of episodeRange) {
      const epBucket = bucket.episodes.get(epNum);
      const isInClient =
        hasSeasonPackInClient ||
        inClientEpisodes.has(`${seasonNumber}:${epNum}`);
      const releaseCount = epBucket?.releaseCount ?? 0;
      const resolutions = epBucket
        ? Array.from(epBucket.resolutions).sort(compareResolutionDesc)
        : [];
      const bestResolution = resolutions[0] ?? null;
      const bestMatchResult = epBucket?.bestMatchResult ?? null;

      let status: EpisodeCoverageStatus;
      if (isInClient) {
        status = "in_client";
        inClientCount += 1;
        availableCount += 1;
      } else if (releaseCount > 0) {
        status = "available";
        availableCount += 1;
        if (bestMatchResult) {
          const resultKey = getResultKey(bestMatchResult);
          if (!queueableSeenKeys.has(resultKey)) {
            queueableSeenKeys.add(resultKey);
            queueableMissingResults.push(bestMatchResult);
          }
        }
      } else {
        status = "missing";
        missingCount += 1;
      }

      cells.push({
        episodeNumber: epNum,
        status,
        releaseCount,
        resolutions,
        bestResolution,
        bestMatchResult,
      });
    }

    const sortedPacks = [...bucket.seasonPacks]
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.result);
    const bestSeasonPackResolution =
      Array.from(bucket.packResolutions).sort(compareResolutionDesc)[0] ?? null;

    const summary: SeasonCoverageSummary = {
      seasonNumber,
      isSpecials,
      maxEpisode,
      cells,
      availableCount,
      inClientCount,
      missingCount,
      queueableMissingResults,
      seasonPacks: sortedPacks,
      bestSeasonPackResolution,
      hasSeasonPackInClient,
    };

    if (isSpecials) {
      specialsSeason = summary;
    } else {
      regularSeasons.push(summary);
    }
  }

  const seasons = specialsSeason
    ? [...regularSeasons, specialsSeason]
    : regularSeasons;

  if (seasons.length === 0) return null;

  return {
    seasons,
    totalSeasons: seasons.length,
  };
}
