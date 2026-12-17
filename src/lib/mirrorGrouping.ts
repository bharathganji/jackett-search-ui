import type { JackettSearchResult } from "@/types/search";

import { getParsedRelease } from "./releaseParser";
import {
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
} from "./resultNormalizer";

function parseSizeBytesSafe(size: number | string): number {
  if (typeof size === "number") {
    return Number.isFinite(size) && size >= 0 ? size : 0;
  }
  const parsed = parseFloat(size);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function getEffectiveYearSafe(result: JackettSearchResult): number | null {
  if (typeof result.Year === "number" && Number.isFinite(result.Year)) {
    return result.Year;
  }
  const match = result.Title.match(/\b((?:19|20)\d{2})\b/);
  if (match?.[1]) {
    const parsed = Number(match[1]);
    if (parsed >= 1900 && parsed <= 2099) {
      return parsed;
    }
  }
  return null;
}

/**
 * Returns all mirrors for a search result (always at least `[result]`).
 */
export function getResultMirrors(
  result: JackettSearchResult
): JackettSearchResult[] {
  if (Array.isArray(result.mirrors) && result.mirrors.length > 0) {
    return result.mirrors;
  }
  return [result];
}

/**
 * Strips the nested `mirrors` property from a result to produce a clean leaf offer.
 */
function toLeafMirror(result: JackettSearchResult): JackettSearchResult {
  if (!result.mirrors) return result;
  const { mirrors: _unused, ...leaf } = result;
  void _unused;
  return leaf;
}

/**
 * Ranks tracker offers: Freeleech first (`DownloadVolumeFactor === 0`),
 * then highest `Seeders`, then lower `DownloadVolumeFactor`, then higher `UploadVolumeFactor`.
 */
export function rankMirrors(
  mirrors: JackettSearchResult[]
): JackettSearchResult[] {
  return [...mirrors].sort((a, b) => {
    const flA = a.DownloadVolumeFactor === 0 ? 1 : 0;
    const flB = b.DownloadVolumeFactor === 0 ? 1 : 0;
    if (flA !== flB) return flB - flA;

    const seedDiff = (Number(b.Seeders) || 0) - (Number(a.Seeders) || 0);
    if (seedDiff !== 0) return seedDiff;

    const dlA = a.DownloadVolumeFactor ?? 1;
    const dlB = b.DownloadVolumeFactor ?? 1;
    if (dlA !== dlB) return dlA - dlB;

    const ulA = a.UploadVolumeFactor ?? 1;
    const ulB = b.UploadVolumeFactor ?? 1;
    if (ulA !== ulB) return ulB - ulA;

    return a.IndexerId.localeCompare(b.IndexerId);
  });
}

function buildGroupedResult(
  mirrors: JackettSearchResult[]
): JackettSearchResult {
  const ranked = rankMirrors(mirrors.map(toLeafMirror));
  const primary = ranked[0]!;
  if (ranked.length <= 1) {
    return primary;
  }
  return {
    ...primary,
    mirrors: ranked,
  };
}

function normalizeTitleForFallback(title: string): string {
  return title
    .toLowerCase()
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/[._\-:/\\()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

interface HashlessSignature {
  normalizedTitle: string;
  year: number | null;
  resolution: string | null;
  videoCodec: string | null;
  source: string | null;
  hdr: string;
  seasonEpisode: string | null;
  sizeBytes: number;
}

function getHashlessSignature(result: JackettSearchResult): HashlessSignature {
  const parsed = getParsedRelease(result);
  return {
    normalizedTitle: normalizeTitleForFallback(result.Title),
    year: getEffectiveYearSafe(result),
    resolution: parsed.resolution,
    videoCodec: parsed.videoCodec,
    source: parsed.source,
    hdr: parsed.hdr.join(","),
    seasonEpisode: parsed.seasonEpisode,
    sizeBytes: parseSizeBytesSafe(result.Size),
  };
}

function isWithinOnePercent(sizeA: number, sizeB: number): boolean {
  if (sizeA <= 0 || sizeB <= 0) return false;
  const maxSize = Math.max(sizeA, sizeB);
  return Math.abs(sizeA - sizeB) <= maxSize * 0.01;
}

function hashlessSignaturesMatch(
  a: HashlessSignature,
  b: HashlessSignature
): boolean {
  if (!a.normalizedTitle || a.normalizedTitle !== b.normalizedTitle) {
    return false;
  }
  if (a.year !== b.year) return false;
  // Conservative: never merge distinct encodings/resolutions/sources/HDR/episodes
  if (a.resolution !== b.resolution) return false;
  if (a.videoCodec !== b.videoCodec) return false;
  if (a.source !== b.source) return false;
  if (a.hdr !== b.hdr) return false;
  if (a.seasonEpisode !== b.seasonEpisode) return false;
  return isWithinOnePercent(a.sizeBytes, b.sizeBytes);
}

function getMirrorIdentity(result: JackettSearchResult): string {
  const indexer = (result.IndexerId || "").trim().toLowerCase();
  const hash = result.InfoHash?.trim().toLowerCase() ?? "";
  const magnet = getPrimaryMagnetUri(result) ?? "";
  const download = getPrimaryDownloadLink(result) ?? "";
  const details = (result.Details || "").trim();
  return `${indexer}|${hash}|${magnet}|${download}|${details}`;
}

/**
 * Merges incoming streamed search results into existing grouped results.
 * Groups by lowercase InfoHash first, with conservative hashless fallback
 * (normalized title, year, identical resolution/codec/source/HDR/episode, and size within 1%).
 */
export function mergeGroupedResults(
  existing: JackettSearchResult[],
  incoming: JackettSearchResult[]
): JackettSearchResult[] {
  if (incoming.length === 0) return existing;

  const groups: JackettSearchResult[][] = existing.map((item) =>
    getResultMirrors(item).map(toLeafMirror)
  );

  // Build O(1) lookup maps for existing groups
  const hashToGroupIdx = new Map<string, number>();
  const hashlessByKey = new Map<
    string,
    Array<{ groupIdx: number; sig: HashlessSignature }>
  >();

  const registerGroup = (groupIdx: number, sample: JackettSearchResult) => {
    const hash = sample.InfoHash?.trim().toLowerCase();
    if (hash) {
      hashToGroupIdx.set(hash, groupIdx);
    } else {
      const sig = getHashlessSignature(sample);
      const bucketKey = `${sig.normalizedTitle}|${sig.year ?? ""}|${sig.resolution ?? ""}|${sig.videoCodec ?? ""}|${sig.source ?? ""}`;
      const bucket = hashlessByKey.get(bucketKey) ?? [];
      bucket.push({ groupIdx, sig });
      hashlessByKey.set(bucketKey, bucket);
    }
  };

  for (let i = 0; i < groups.length; i++) {
    const first = groups[i]?.[0];
    if (first) {
      registerGroup(i, first);
    }
  }

  for (const rawItem of incoming) {
    const leaf = toLeafMirror(rawItem);
    const hash = leaf.InfoHash?.trim().toLowerCase();
    let matchedGroupIdx: number | undefined;

    if (hash) {
      matchedGroupIdx = hashToGroupIdx.get(hash);
    } else {
      const sig = getHashlessSignature(leaf);
      const bucketKey = `${sig.normalizedTitle}|${sig.year ?? ""}|${sig.resolution ?? ""}|${sig.videoCodec ?? ""}|${sig.source ?? ""}`;
      const candidates = hashlessByKey.get(bucketKey);
      if (candidates) {
        for (const candidate of candidates) {
          if (hashlessSignaturesMatch(candidate.sig, sig)) {
            matchedGroupIdx = candidate.groupIdx;
            break;
          }
        }
      }
    }

    if (matchedGroupIdx !== undefined) {
      const group = groups[matchedGroupIdx]!;
      const leafId = getMirrorIdentity(leaf);
      const alreadyExists = group.some(
        (existingMirror) => getMirrorIdentity(existingMirror) === leafId
      );
      if (!alreadyExists) {
        group.push(leaf);
      }
    } else {
      const newIdx = groups.length;
      groups.push([leaf]);
      registerGroup(newIdx, leaf);
    }
  }

  return groups.map(buildGroupedResult);
}

/**
 * Evaluates active indexer and freeleech filters against all mirrors of a grouped release.
 * Returns null if no mirror matches; otherwise returns a result with the best matching mirror
 * promoted to the top-level fields while preserving the full `mirrors` array.
 */
export function promoteMatchingMirror(
  result: JackettSearchResult,
  selectedIndexerFilters: string[],
  freeleechOnly: boolean
): JackettSearchResult | null {
  const allMirrors = getResultMirrors(result);
  const indexerSet =
    selectedIndexerFilters.length > 0 ? new Set(selectedIndexerFilters) : null;

  if (!indexerSet && !freeleechOnly) {
    return result;
  }

  const matching = allMirrors.filter((mirror) => {
    if (indexerSet && !indexerSet.has(mirror.IndexerId)) {
      return false;
    }
    if (freeleechOnly && mirror.DownloadVolumeFactor !== 0) {
      return false;
    }
    return true;
  });

  if (matching.length === 0) {
    return null;
  }

  const bestMatch = rankMirrors(matching)[0]!;
  if (allMirrors.length <= 1) {
    return bestMatch;
  }

  // If the current primary already IS the best matching mirror, preserve object reference
  if (
    result.IndexerId === bestMatch.IndexerId &&
    result.Link === bestMatch.Link &&
    result.Seeders === bestMatch.Seeders &&
    result.DownloadVolumeFactor === bestMatch.DownloadVolumeFactor
  ) {
    return result;
  }

  return {
    ...bestMatch,
    mirrors: allMirrors,
  };
}
