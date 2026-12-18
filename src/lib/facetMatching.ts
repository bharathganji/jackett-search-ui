import type { DownloadTorrentItem } from "@/lib/api";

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

export const BYTES_PER_GB = 1024 ** 3;

export interface FacetMatchContext {
  liveStatusByHash?: ReadonlyMap<string, DownloadTorrentItem> | undefined;
  sentKeys?: ReadonlySet<string> | undefined;
}

export function isResultInClient(
  result: JackettSearchResult,
  context?: FacetMatchContext
): boolean {
  if (!context) return false;
  if (context.liveStatusByHash) {
    const hash = result.InfoHash?.trim().toLowerCase();
    if (hash && context.liveStatusByHash.has(hash)) {
      return true;
    }
  }
  if (context.sentKeys && context.sentKeys.has(getResultKey(result))) {
    return true;
  }
  return false;
}

export function parseSizeBytes(size: number | string): number {
  if (typeof size === "number") {
    return Number.isFinite(size) && size >= 0 ? size : 0;
  }
  const parsed = parseFloat(size);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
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
  isSeasonPack: boolean;
  isEpisode: boolean;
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
    isSeasonPack: parsed.isSeasonPack,
    isEpisode: parsed.isEpisode,
    publishTimestamp,
    trackerType,
    hasFreeleech,
  };

  facetMetadataCache.set(canonical, metadata);
  return metadata;
}

/**
 * Evaluates structured facet filters against a single result.
 */
export function matchesStructuredFacets(
  result: JackettSearchResult,
  facets: StructuredFacetFilters,
  nowMs: number = Date.now(),
  context?: FacetMatchContext
): boolean {
  const meta = getResultFacetMetadata(result);

  if (facets.hideDead && meta.seeders <= 0) {
    return false;
  }

  if (facets.minSeeders !== null && meta.seeders < facets.minSeeders) {
    return false;
  }

  if (facets.sizePreset !== null && meta.sizePreset !== facets.sizePreset) {
    return false;
  }

  if (
    facets.minGB !== null &&
    facets.minGB !== undefined &&
    meta.bytes < facets.minGB * BYTES_PER_GB
  ) {
    return false;
  }

  if (
    facets.maxGB !== null &&
    facets.maxGB !== undefined &&
    meta.bytes > facets.maxGB * BYTES_PER_GB
  ) {
    return false;
  }

  if (facets.hideInClient && isResultInClient(result, context)) {
    return false;
  }

  if (facets.qualities.length > 0) {
    let matchesAnyQuality = false;
    for (let i = 0; i < facets.qualities.length; i++) {
      if (meta.qualities.has(facets.qualities[i]!)) {
        matchesAnyQuality = true;
        break;
      }
    }
    if (!matchesAnyQuality) {
      return false;
    }
  }

  if (facets.codecs.length > 0) {
    let matchesAnyCodec = false;
    for (let i = 0; i < facets.codecs.length; i++) {
      if (meta.codecs.has(facets.codecs[i]!)) {
        matchesAnyCodec = true;
        break;
      }
    }
    if (!matchesAnyCodec) {
      return false;
    }
  }

  if (facets.sources && facets.sources.length > 0) {
    if (!meta.source || !facets.sources.includes(meta.source)) {
      return false;
    }
  }

  if (facets.hdr && facets.hdr.length > 0) {
    let matchesAnyHdr = false;
    for (let i = 0; i < facets.hdr.length; i++) {
      if (meta.hdr.includes(facets.hdr[i]!)) {
        matchesAnyHdr = true;
        break;
      }
    }
    if (!matchesAnyHdr) {
      return false;
    }
  }

  if (facets.year !== null && meta.year !== facets.year) {
    return false;
  }

  if (facets.freeleechOnly && !meta.hasFreeleech) {
    return false;
  }

  if (facets.seasons && facets.seasons.length > 0) {
    if (
      meta.seasonNumber === null ||
      !facets.seasons.includes(meta.seasonNumber)
    ) {
      return false;
    }
  }

  if (facets.tvMode === "pack" && !meta.isSeasonPack) {
    return false;
  }
  if (facets.tvMode === "episode" && !meta.isEpisode) {
    return false;
  }

  if (facets.audio && facets.audio.length > 0) {
    if (!meta.audio || !facets.audio.includes(meta.audio)) {
      return false;
    }
  }

  if (facets.releaseGroups && facets.releaseGroups.length > 0) {
    const allowed = facets.releaseGroups.map((g) => g.trim().toLowerCase());
    if (!meta.releaseGroupLower || !allowed.includes(meta.releaseGroupLower)) {
      return false;
    }
  }

  if (
    facets.publishAge !== null &&
    facets.publishAge !== undefined &&
    !matchesPublishAge(meta.publishTimestamp, facets.publishAge, nowMs)
  ) {
    return false;
  }

  if (
    facets.trackerType !== null &&
    facets.trackerType !== undefined &&
    meta.trackerType !== facets.trackerType
  ) {
    return false;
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
    (facets.tvMode ? 1 : 0) +
    (facets.audio?.length ?? 0) +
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
