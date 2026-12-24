import type {
  JackettSearchResult,
  PublishAgePreset,
  SizePreset,
  StructuredFacetFilters,
  TrackerTypeFilter,
} from "../types/search";
import { getResultMirrors, normalizeMirrorTrackerType } from "./mirrorGrouping";
import { getParsedRelease } from "./releaseParser";
import { resolveCanonicalResult } from "./resultAliasRegistry";
import { getResultKey } from "./resultNormalizer";
import { BYTES_PER_GB, parseSizeBytes } from "./sizeUtils";

export { parseSizeBytes };

export interface FacetMatchContext {
  liveInfoHashes?: ReadonlySet<string> | undefined;
  sentKeys?: ReadonlySet<string> | undefined;
  releaseGroupsLower?: ReadonlySet<string> | undefined;
}

export function isResultInClient(
  result: JackettSearchResult,
  context?: FacetMatchContext
): boolean {
  if (!context) return false;
  if (context.liveInfoHashes) {
    const hash = result.InfoHash?.trim().toLowerCase();
    if (hash && context.liveInfoHashes.has(hash)) {
      return true;
    }
  }
  if (context.sentKeys && context.sentKeys.has(getResultKey(result))) {
    return true;
  }
  return false;
}

const PUBLISH_AGE_MS: Record<PublishAgePreset, number> = {
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
  "1y": 365 * 24 * 60 * 60 * 1000,
};

export function matchesPublishAge(
  publishTimestamp: number | null,
  preset: PublishAgePreset,
  nowMs: number = Date.now()
): boolean {
  if (publishTimestamp === null) return false;
  return nowMs - publishTimestamp <= PUBLISH_AGE_MS[preset];
}

/**
 * Extracts release year from normalized result.Year or from Title as fallback
 */
export function getEffectiveResultYear(
  result: JackettSearchResult
): number | null {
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

export interface CachedFacetMetadata {
  seeders: number;
  bytes: number;
  sizePreset: SizePreset;
  year: number | null;
  qualities: ReadonlySet<string>;
  codecs: ReadonlySet<string>;
  source: string | null;
  hdr: readonly string[];
  audio: string | null;
  releaseGroup: string | null;
  releaseGroupLower: string | null;
  seasonNumber: number | null;
  episodeNumbers: readonly number[];
  isSeasonPack: boolean;
  isEpisode: boolean;
  languages: readonly string[];
  audioFlags: readonly string[];
  editions: readonly string[];
  publishTimestamp: number | null;
  trackerType: TrackerTypeFilter | null;
  hasFreeleech: boolean;
}

const facetMetadataCache = new WeakMap<
  JackettSearchResult,
  CachedFacetMetadata
>();

/**
 * Computes and caches per-result structured facet attributes in a WeakMap keyed by
 * canonical result object identity, deriving resolution/codec/source/HDR/audio/TV/group from
 * releaseParser.ts so facets and displayed release badges never drift.
 */
export function getResultFacetMetadata(
  result: JackettSearchResult
): CachedFacetMetadata {
  const canonical = resolveCanonicalResult(result);
  const cached = facetMetadataCache.get(canonical);
  if (cached) {
    return cached;
  }

  const seeders = Number(canonical.Seeders) || 0;
  const bytes = parseSizeBytes(canonical.Size);
  const sizePreset: SizePreset =
    bytes < 2 * BYTES_PER_GB
      ? "lt2"
      : bytes <= 10 * BYTES_PER_GB
        ? "2to10"
        : "gt10";

  const parsed = getParsedRelease(canonical);
  const qualities = new Set<string>();
  if (parsed.resolution) {
    qualities.add(parsed.resolution);
  }

  const codecs = new Set<string>();
  if (parsed.videoCodec) {
    codecs.add(parsed.videoCodec);
  }
  if (parsed.source === "REMUX") {
    codecs.add("REMUX");
  }

  const year = getEffectiveResultYear(canonical);
  const mirrors = getResultMirrors(canonical);
  let hasFreeleech = false;
  for (let i = 0; i < mirrors.length; i++) {
    if (mirrors[i]?.DownloadVolumeFactor === 0) {
      hasFreeleech = true;
      break;
    }
  }

  let publishTimestamp: number | null = null;
  if (canonical.PublishDate) {
    const parsedTs = Date.parse(canonical.PublishDate);
    if (!Number.isNaN(parsedTs)) {
      publishTimestamp = parsedTs;
    }
  }

  const trackerType = normalizeMirrorTrackerType(canonical.TrackerType);

  const metadata: CachedFacetMetadata = {
    seeders,
    bytes,
    sizePreset,
    year,
    qualities,
    codecs,
    source: parsed.source,
    hdr: parsed.hdr,
    audio: parsed.audio,
    releaseGroup: parsed.releaseGroup,
    releaseGroupLower: parsed.releaseGroup
      ? parsed.releaseGroup.toLowerCase()
      : null,
    seasonNumber: parsed.seasonNumber,
    episodeNumbers: parsed.episodeNumbers,
    isSeasonPack: parsed.isSeasonPack,
    isEpisode: parsed.isEpisode,
    languages: parsed.languages,
    audioFlags: parsed.audioFlags,
    editions: parsed.editions,
    publishTimestamp,
    trackerType,
    hasFreeleech,
  };

  facetMetadataCache.set(canonical, metadata);
  return metadata;
}

export interface PreparedFacetFilters {
  facets: StructuredFacetFilters;
  minBytes: number | null;
  maxBytes: number | null;
  releaseGroupsLower: ReadonlySet<string> | null;
}

export function prepareFacetFilters(
  facets: StructuredFacetFilters,
  context?: FacetMatchContext
): PreparedFacetFilters {
  let releaseGroupsLower: ReadonlySet<string> | null = null;
  if (facets.releaseGroups && facets.releaseGroups.length > 0) {
    if (context?.releaseGroupsLower) {
      releaseGroupsLower = context.releaseGroupsLower;
    } else {
      const set = new Set<string>();
      for (const g of facets.releaseGroups) {
        const normalized = g.trim().toLowerCase();
        if (normalized) set.add(normalized);
      }
      releaseGroupsLower = set.size > 0 ? set : null;
    }
  }

  return {
    facets,
    minBytes:
      facets.minGB !== null && facets.minGB !== undefined
        ? facets.minGB * BYTES_PER_GB
        : null,
    maxBytes:
      facets.maxGB !== null && facets.maxGB !== undefined
        ? facets.maxGB * BYTES_PER_GB
        : null,
    releaseGroupsLower,
  };
}

export function matchesHardReleaseConstraints(
  meta: CachedFacetMetadata,
  prepared: PreparedFacetFilters
): boolean {
  if (prepared.facets.year !== null && meta.year !== prepared.facets.year) {
    return false;
  }
  if (prepared.minBytes !== null && meta.bytes < prepared.minBytes) {
    return false;
  }
  if (prepared.maxBytes !== null && meta.bytes > prepared.maxBytes) {
    return false;
  }
  return true;
}

export type ReleaseFacetDimensionId =
  | "sizePreset"
  | "qualities"
  | "codecs"
  | "sources"
  | "hdr"
  | "seasons"
  | "episodes"
  | "tvMode"
  | "audio"
  | "languages"
  | "audioFlags"
  | "editions"
  | "releaseGroups"
  | "publishAge"
  | "hideInClient";

export interface ReleaseFacetDimension {
  id: ReleaseFacetDimensionId;
  isActive: (prepared: PreparedFacetFilters) => boolean;
  matches: (
    meta: CachedFacetMetadata,
    prepared: PreparedFacetFilters,
    nowMs: number,
    inClient: boolean
  ) => boolean;
}

export const RELEASE_FACET_DIMENSIONS: readonly ReleaseFacetDimension[] = [
  {
    id: "sizePreset",
    isActive: (p) => p.facets.sizePreset !== null,
    matches: (meta, p) => meta.sizePreset === p.facets.sizePreset,
  },
  {
    id: "qualities",
    isActive: (p) => p.facets.qualities.length > 0,
    matches: (meta, p) => p.facets.qualities.some((q) => meta.qualities.has(q)),
  },
  {
    id: "codecs",
    isActive: (p) => p.facets.codecs.length > 0,
    matches: (meta, p) => p.facets.codecs.some((c) => meta.codecs.has(c)),
  },
  {
    id: "sources",
    isActive: (p) => Boolean(p.facets.sources && p.facets.sources.length > 0),
    matches: (meta, p) =>
      Boolean(meta.source && p.facets.sources?.includes(meta.source)),
  },
  {
    id: "hdr",
    isActive: (p) => Boolean(p.facets.hdr && p.facets.hdr.length > 0),
    matches: (meta, p) =>
      Boolean(p.facets.hdr?.some((h) => meta.hdr.includes(h))),
  },
  {
    id: "seasons",
    isActive: (p) => Boolean(p.facets.seasons && p.facets.seasons.length > 0),
    matches: (meta, p) =>
      meta.seasonNumber !== null &&
      Boolean(p.facets.seasons?.includes(meta.seasonNumber)),
  },
  {
    id: "episodes",
    isActive: (p) => Boolean(p.facets.episodes && p.facets.episodes.length > 0),
    matches: (meta, p) =>
      meta.isSeasonPack ||
      Boolean(
        p.facets.episodes?.some((ep) => meta.episodeNumbers.includes(ep))
      ),
  },
  {
    id: "tvMode",
    isActive: (p) => Boolean(p.facets.tvMode),
    matches: (meta, p) =>
      p.facets.tvMode === "pack" ? meta.isSeasonPack : meta.isEpisode,
  },
  {
    id: "audio",
    isActive: (p) => Boolean(p.facets.audio && p.facets.audio.length > 0),
    matches: (meta, p) =>
      Boolean(meta.audio && p.facets.audio?.includes(meta.audio)),
  },
  {
    id: "languages",
    isActive: (p) =>
      Boolean(p.facets.languages && p.facets.languages.length > 0),
    matches: (meta, p) =>
      Boolean(
        p.facets.languages?.some((lang) => meta.languages.includes(lang))
      ),
  },
  {
    id: "audioFlags",
    isActive: (p) =>
      Boolean(p.facets.audioFlags && p.facets.audioFlags.length > 0),
    matches: (meta, p) =>
      Boolean(
        p.facets.audioFlags?.some((flag) => meta.audioFlags.includes(flag))
      ),
  },
  {
    id: "editions",
    isActive: (p) => Boolean(p.facets.editions && p.facets.editions.length > 0),
    matches: (meta, p) =>
      Boolean(p.facets.editions?.some((ed) => meta.editions.includes(ed))),
  },
  {
    id: "releaseGroups",
    isActive: (p) => p.releaseGroupsLower !== null,
    matches: (meta, p) =>
      Boolean(
        meta.releaseGroupLower &&
        p.releaseGroupsLower?.has(meta.releaseGroupLower)
      ),
  },
  {
    id: "publishAge",
    isActive: (p) =>
      p.facets.publishAge !== null && p.facets.publishAge !== undefined,
    matches: (meta, p, nowMs) =>
      matchesPublishAge(meta.publishTimestamp, p.facets.publishAge!, nowMs),
  },
  {
    id: "hideInClient",
    isActive: (p) => Boolean(p.facets.hideInClient),
    matches: (_meta, _p, _nowMs, inClient) => !inClient,
  },
];

/**
 * Evaluates structured facet filters against a single result.
 * Callers iterating over many results may pass a precomputed `preparedOverride`
 * from `prepareFacetFilters` to avoid repeating per-row filter preparation.
 */
export function matchesStructuredFacets(
  result: JackettSearchResult,
  facets: StructuredFacetFilters,
  nowMs: number = Date.now(),
  context?: FacetMatchContext,
  preparedOverride?: PreparedFacetFilters
): boolean {
  const meta = getResultFacetMetadata(result);

  if (facets.hideDead && meta.seeders <= 0) {
    return false;
  }

  if (facets.minSeeders !== null && meta.seeders < facets.minSeeders) {
    return false;
  }

  if (facets.freeleechOnly && !meta.hasFreeleech) {
    return false;
  }

  if (
    facets.trackerType !== null &&
    facets.trackerType !== undefined &&
    meta.trackerType !== facets.trackerType
  ) {
    return false;
  }

  const prepared = preparedOverride ?? prepareFacetFilters(facets, context);
  if (!matchesHardReleaseConstraints(meta, prepared)) {
    return false;
  }

  const inClient = facets.hideInClient
    ? isResultInClient(result, context)
    : false;

  for (let i = 0; i < RELEASE_FACET_DIMENSIONS.length; i++) {
    const dim = RELEASE_FACET_DIMENSIONS[i]!;
    if (
      dim.isActive(prepared) &&
      !dim.matches(meta, prepared, nowMs, inClient)
    ) {
      return false;
    }
  }

  return true;
}

export function countActiveFacetFilters(
  facets: StructuredFacetFilters
): number {
  return (
    (facets.hideDead ? 1 : 0) +
    (facets.minSeeders !== null ? 1 : 0) +
    (facets.sizePreset !== null ? 1 : 0) +
    facets.qualities.length +
    facets.codecs.length +
    (facets.sources?.length ?? 0) +
    (facets.hdr?.length ?? 0) +
    (facets.year !== null ? 1 : 0) +
    (facets.freeleechOnly ? 1 : 0) +
    (facets.seasons?.length ?? 0) +
    (facets.episodes?.length ?? 0) +
    (facets.tvMode ? 1 : 0) +
    (facets.audio?.length ?? 0) +
    (facets.languages?.length ?? 0) +
    (facets.audioFlags?.length ?? 0) +
    (facets.editions?.length ?? 0) +
    (facets.releaseGroups?.length ?? 0) +
    (facets.publishAge ? 1 : 0) +
    (facets.trackerType ? 1 : 0) +
    (facets.hideInClient ? 1 : 0) +
    (facets.minGB !== null && facets.minGB !== undefined ? 1 : 0) +
    (facets.maxGB !== null && facets.maxGB !== undefined ? 1 : 0)
  );
}

export function hasActiveFacetFilters(facets: StructuredFacetFilters): boolean {
  return countActiveFacetFilters(facets) > 0;
}

export function hasTvReleaseControls(opts: {
  facets: StructuredFacetFilters;
  showTvFacets?: boolean | undefined;
  hasTrackerTypes?: boolean | undefined;
  availableAudio?: readonly string[] | undefined;
  availableReleaseGroups?: readonly string[] | undefined;
  availableLanguages?: readonly string[] | undefined;
  availableAudioFlags?: readonly string[] | undefined;
  availableEditions?: readonly string[] | undefined;
}): boolean {
  const { facets } = opts;
  return Boolean(
    opts.showTvFacets ||
    opts.hasTrackerTypes ||
    facets.publishAge ||
    facets.trackerType ||
    opts.availableAudio?.length ||
    opts.availableReleaseGroups?.length ||
    facets.releaseGroups.length ||
    opts.availableLanguages?.length ||
    opts.availableAudioFlags?.length ||
    opts.availableEditions?.length ||
    facets.languages?.length ||
    facets.audioFlags?.length ||
    facets.editions?.length
  );
}
