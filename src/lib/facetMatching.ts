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
  const hash = result.InfoHash?.trim().toLowerCase();
  return Boolean(
    (hash && context.liveInfoHashes?.has(hash)) ||
    context.sentKeys?.has(getResultKey(result))
  );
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
  musicFormat: string | null;
  musicMedia: string | null;
  bookFormat: string | null;
  genres: readonly string[];
  genresLower: ReadonlySet<string>;
  tags: readonly string[];
  tagsLower: ReadonlySet<string>;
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
  const qualities = new Set<string>(
    parsed.resolution ? [parsed.resolution] : []
  );
  const codecs = new Set<string>(parsed.videoCodec ? [parsed.videoCodec] : []);
  if (parsed.source === "REMUX") codecs.add("REMUX");

  const year = getEffectiveResultYear(canonical);
  const mirrors = getResultMirrors(canonical);
  const hasFreeleech = mirrors.some((m) => m.DownloadVolumeFactor === 0);
  const parsedTs = canonical.PublishDate
    ? Date.parse(canonical.PublishDate)
    : Number.NaN;
  const publishTimestamp = Number.isNaN(parsedTs) ? null : parsedTs;

  const trackerType = normalizeMirrorTrackerType(canonical.TrackerType);
  const genreMap = new Map<string, string>();
  const tagMap = new Map<string, string>();
  const addTerms = (
    map: Map<string, string>,
    items: readonly string[] | null | undefined
  ) => {
    for (const raw of items ?? []) {
      const k = raw.trim().toLowerCase();
      if (k && !map.has(k)) map.set(k, raw.trim());
    }
  };
  for (const m of mirrors) {
    addTerms(genreMap, m.Genres);
    addTerms(tagMap, m.Tags);
  }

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
    musicFormat: parsed.musicFormat,
    musicMedia: parsed.musicMedia,
    bookFormat: parsed.bookFormat,
    genres: Array.from(genreMap.values()),
    genresLower: new Set(genreMap.keys()),
    tags: Array.from(tagMap.values()),
    tagsLower: new Set(tagMap.keys()),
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
  genresLower: ReadonlySet<string> | null;
  tagsLower: ReadonlySet<string> | null;
}

function toLowerSet(
  values: readonly string[] | undefined
): ReadonlySet<string> | null {
  if (!values || values.length === 0) return null;
  const set = new Set<string>();
  for (const v of values) {
    const normalized = v.trim().toLowerCase();
    if (normalized) set.add(normalized);
  }
  return set.size > 0 ? set : null;
}

export function prepareFacetFilters(
  facets: StructuredFacetFilters,
  context?: FacetMatchContext
): PreparedFacetFilters {
  const releaseGroupsLower =
    facets.releaseGroups && facets.releaseGroups.length > 0
      ? (context?.releaseGroupsLower ?? toLowerSet(facets.releaseGroups))
      : null;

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
    genresLower: toLowerSet(facets.genres),
    tagsLower: toLowerSet(facets.tags),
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
  | "musicFormats"
  | "musicMedia"
  | "bookFormats"
  | "genres"
  | "tags"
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

type ScalarFacetKey =
  "sources" | "audio" | "musicFormats" | "musicMedia" | "bookFormats";
type ScalarMetaKey =
  "source" | "audio" | "musicFormat" | "musicMedia" | "bookFormat";
type ArrayFacetKey = "hdr" | "languages" | "audioFlags" | "editions";
type LowerSetKey = "genresLower" | "tagsLower";

const scalarDim = (
  id: ScalarFacetKey,
  metaKey: ScalarMetaKey
): ReleaseFacetDimension => ({
  id,
  isActive: (p) => Boolean(p.facets[id]?.length),
  matches: (meta, p) =>
    Boolean(meta[metaKey] && p.facets[id]?.includes(meta[metaKey])),
});

const arrayDim = (id: ArrayFacetKey): ReleaseFacetDimension => ({
  id,
  isActive: (p) => Boolean(p.facets[id]?.length),
  matches: (meta, p) =>
    Boolean(p.facets[id]?.some((v) => meta[id].includes(v))),
});

const lowerSetDim = (
  id: "genres" | "tags",
  key: LowerSetKey
): ReleaseFacetDimension => ({
  id,
  isActive: (p) => p[key] !== null,
  matches: (meta, p) => {
    const selected = p[key];
    if (!selected) return true;
    for (const item of selected) if (meta[key].has(item)) return true;
    return false;
  },
});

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
  scalarDim("sources", "source"),
  arrayDim("hdr"),
  {
    id: "seasons",
    isActive: (p) => Boolean(p.facets.seasons?.length),
    matches: (meta, p) =>
      meta.seasonNumber !== null &&
      Boolean(p.facets.seasons?.includes(meta.seasonNumber)),
  },
  {
    id: "episodes",
    isActive: (p) => Boolean(p.facets.episodes?.length),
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
  scalarDim("audio", "audio"),
  arrayDim("languages"),
  arrayDim("audioFlags"),
  arrayDim("editions"),
  {
    id: "releaseGroups",
    isActive: (p) => p.releaseGroupsLower !== null,
    matches: (meta, p) =>
      Boolean(
        meta.releaseGroupLower &&
        p.releaseGroupsLower?.has(meta.releaseGroupLower)
      ),
  },
  scalarDim("musicFormats", "musicFormat"),
  scalarDim("musicMedia", "musicMedia"),
  scalarDim("bookFormats", "bookFormat"),
  lowerSetDim("genres", "genresLower"),
  lowerSetDim("tags", "tagsLower"),
  {
    id: "publishAge",
    isActive: (p) => p.facets.publishAge != null,
    matches: (meta, p, nowMs) =>
      matchesPublishAge(meta.publishTimestamp, p.facets.publishAge!, nowMs),
  },
  {
    id: "hideInClient",
    isActive: (p) => Boolean(p.facets.hideInClient),
    matches: (_meta, _p, _nowMs, inClient) => !inClient,
  },
];

export function matchesStructuredFacets(
  result: JackettSearchResult,
  facets: StructuredFacetFilters,
  nowMs: number = Date.now(),
  context?: FacetMatchContext,
  preparedOverride?: PreparedFacetFilters
): boolean {
  const meta = getResultFacetMetadata(result);
  if (facets.hideDead && meta.seeders <= 0) return false;
  if (facets.minSeeders !== null && meta.seeders < facets.minSeeders)
    return false;
  if (facets.freeleechOnly && !meta.hasFreeleech) return false;
  if (facets.trackerType != null && meta.trackerType !== facets.trackerType)
    return false;

  const prepared = preparedOverride ?? prepareFacetFilters(facets, context);
  if (!matchesHardReleaseConstraints(meta, prepared)) return false;

  const inClient = facets.hideInClient
    ? isResultInClient(result, context)
    : false;
  for (let i = 0; i < RELEASE_FACET_DIMENSIONS.length; i++) {
    const dim = RELEASE_FACET_DIMENSIONS[i]!;
    if (dim.isActive(prepared) && !dim.matches(meta, prepared, nowMs, inClient))
      return false;
  }
  return true;
}

export {
  countActiveFacetFilters,
  hasActiveFacetFilters,
} from "./emptyFilterScoring";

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
