import type {
  JackettSearchResult,
  PublishAgePreset,
  SizePreset,
  StructuredFacetFilters,
  TrackerTypeFilter,
  TvPackMode,
} from "@/types/search";

import {
  type CachedFacetMetadata,
  type FacetMatchContext,
  RELEASE_FACET_DIMENSIONS,
  type ReleaseFacetDimensionId,
  getResultFacetMetadata,
  isResultInClient,
  matchesHardReleaseConstraints,
  matchesPublishAge,
  prepareFacetFilters,
} from "./facetMatching";
import {
  getResultMirrors,
  normalizeMirrorTrackerType,
  promoteMatchingMirror,
} from "./mirrorGrouping";
import {
  RELEASE_AUDIO_FLAG_OPTIONS,
  RELEASE_AUDIO_OPTIONS,
  RELEASE_BOOK_FORMAT_OPTIONS,
  RELEASE_CODEC_OPTIONS,
  RELEASE_EDITION_OPTIONS,
  RELEASE_HDR_OPTIONS,
  RELEASE_LANGUAGE_OPTIONS,
  RELEASE_MUSIC_FORMAT_OPTIONS,
  RELEASE_MUSIC_MEDIA_OPTIONS,
  RELEASE_QUALITY_OPTIONS,
  RELEASE_SOURCE_OPTIONS,
} from "./releaseParser";

export const QUALITY_FACET_OPTIONS = RELEASE_QUALITY_OPTIONS;
export const CODEC_FACET_OPTIONS = RELEASE_CODEC_OPTIONS;
export const SOURCE_FACET_OPTIONS = RELEASE_SOURCE_OPTIONS;
export const HDR_FACET_OPTIONS = RELEASE_HDR_OPTIONS;
export const AUDIO_FACET_OPTIONS = RELEASE_AUDIO_OPTIONS;
export const LANGUAGE_FACET_OPTIONS = RELEASE_LANGUAGE_OPTIONS;
export const AUDIO_FLAG_FACET_OPTIONS = RELEASE_AUDIO_FLAG_OPTIONS;
export const EDITION_FACET_OPTIONS = RELEASE_EDITION_OPTIONS;
export const MUSIC_FORMAT_FACET_OPTIONS = RELEASE_MUSIC_FORMAT_OPTIONS;
export const MUSIC_MEDIA_FACET_OPTIONS = RELEASE_MUSIC_MEDIA_OPTIONS;
export const BOOK_FORMAT_FACET_OPTIONS = RELEASE_BOOK_FORMAT_OPTIONS;
const MIN_SEEDER_FACET_OPTIONS = [5, 20, 50] as const;
export const PUBLISH_AGE_FACET_OPTIONS: readonly PublishAgePreset[] = [
  "24h",
  "7d",
  "30d",
  "1y",
];
export const TRACKER_TYPE_FACET_OPTIONS: readonly TrackerTypeFilter[] = [
  "public",
  "private",
];
export const TV_PACK_MODE_OPTIONS: readonly TvPackMode[] = ["pack", "episode"];

export interface FacetMatchCounts {
  hideDead: number;
  hideInClient: number;
  minSeeders: Record<number, number>;
  sizePreset: Record<SizePreset, number>;
  qualities: Record<string, number>;
  codecs: Record<string, number>;
  sources: Record<string, number>;
  hdr: Record<string, number>;
  freeleech: number;
  seasons: Record<number, number>;
  tvMode: Record<TvPackMode, number>;
  audio: Record<string, number>;
  languages: Record<string, number>;
  audioFlags: Record<string, number>;
  editions: Record<string, number>;
  releaseGroups: Record<string, number>;
  musicFormats: Record<string, number>;
  musicMedia: Record<string, number>;
  bookFormats: Record<string, number>;
  genres: Record<string, number>;
  tags: Record<string, number>;
  publishAge: Record<PublishAgePreset, number>;
  trackerType: Record<TrackerTypeFilter, number>;
}

type DimensionIncrementer = (
  counts: FacetMatchCounts,
  meta: CachedFacetMetadata,
  nowMs: number,
  inClient: boolean
) => void;

function incrementKnownKey(
  record: Record<string, number>,
  key: string | null
): void {
  if (key && record[key] !== undefined) {
    record[key]!++;
  }
}

function incrementKnownKeys(
  record: Record<string, number>,
  values: Iterable<string>
): void {
  for (const key of values) {
    if (record[key] !== undefined) record[key]!++;
  }
}

const RELEASE_DIMENSION_INCREMENTERS: Record<
  ReleaseFacetDimensionId,
  DimensionIncrementer
> = {
  sizePreset: (c, m) => {
    c.sizePreset[m.sizePreset]++;
  },
  qualities: (c, m) => incrementKnownKeys(c.qualities, m.qualities),
  codecs: (c, m) => incrementKnownKeys(c.codecs, m.codecs),
  sources: (c, m) => incrementKnownKey(c.sources, m.source),
  hdr: (c, m) => incrementKnownKeys(c.hdr, m.hdr),
  seasons: (c, m) => {
    if (m.seasonNumber !== null) {
      c.seasons[m.seasonNumber] = (c.seasons[m.seasonNumber] ?? 0) + 1;
    }
  },
  episodes: () => {},
  tvMode: (c, m) => {
    if (m.isSeasonPack) c.tvMode.pack++;
    if (m.isEpisode) c.tvMode.episode++;
  },
  audio: (c, m) => incrementKnownKey(c.audio, m.audio),
  languages: (c, m) => incrementKnownKeys(c.languages, m.languages),
  audioFlags: (c, m) => incrementKnownKeys(c.audioFlags, m.audioFlags),
  editions: (c, m) => incrementKnownKeys(c.editions, m.editions),
  releaseGroups: (c, m) => {
    if (m.releaseGroupLower) {
      c.releaseGroups[m.releaseGroupLower] =
        (c.releaseGroups[m.releaseGroupLower] ?? 0) + 1;
    }
  },
  musicFormats: (c, m) => incrementKnownKey(c.musicFormats, m.musicFormat),
  musicMedia: (c, m) => incrementKnownKey(c.musicMedia, m.musicMedia),
  bookFormats: (c, m) => incrementKnownKey(c.bookFormats, m.bookFormat),
  genres: (c, m) => {
    for (const g of m.genresLower) c.genres[g] = (c.genres[g] ?? 0) + 1;
  },
  tags: (c, m) => {
    for (const t of m.tagsLower) c.tags[t] = (c.tags[t] ?? 0) + 1;
  },
  publishAge: (c, m, nowMs) => {
    for (const preset of PUBLISH_AGE_FACET_OPTIONS) {
      if (matchesPublishAge(m.publishTimestamp, preset, nowMs))
        c.publishAge[preset]++;
    }
  },
  hideInClient: (c, _m, _nowMs, inClient) => {
    if (!inClient) c.hideInClient++;
  },
};

function createZeroRecord<K extends string | number>(
  keys: readonly K[]
): Record<K, number> {
  const out = {} as Record<K, number>;
  for (const key of keys) out[key] = 0;
  return out;
}

function createEmptyFacetCounts(): FacetMatchCounts {
  return {
    hideDead: 0,
    hideInClient: 0,
    minSeeders: createZeroRecord(MIN_SEEDER_FACET_OPTIONS),
    sizePreset: { lt2: 0, "2to10": 0, gt10: 0 },
    qualities: createZeroRecord(QUALITY_FACET_OPTIONS),
    codecs: createZeroRecord(CODEC_FACET_OPTIONS),
    sources: createZeroRecord(SOURCE_FACET_OPTIONS),
    hdr: createZeroRecord(HDR_FACET_OPTIONS),
    freeleech: 0,
    seasons: {},
    tvMode: createZeroRecord(TV_PACK_MODE_OPTIONS),
    audio: createZeroRecord(AUDIO_FACET_OPTIONS),
    languages: createZeroRecord(LANGUAGE_FACET_OPTIONS),
    audioFlags: createZeroRecord(AUDIO_FLAG_FACET_OPTIONS),
    editions: createZeroRecord(EDITION_FACET_OPTIONS),
    releaseGroups: {},
    musicFormats: createZeroRecord(MUSIC_FORMAT_FACET_OPTIONS),
    musicMedia: createZeroRecord(MUSIC_MEDIA_FACET_OPTIONS),
    bookFormats: createZeroRecord(BOOK_FORMAT_FACET_OPTIONS),
    genres: {},
    tags: {},
    publishAge: createZeroRecord(PUBLISH_AGE_FACET_OPTIONS),
    trackerType: createZeroRecord(TRACKER_TYPE_FACET_OPTIONS),
  };
}

interface MirrorEvaluation {
  hasFullMirrorMatch: boolean;
  canHideDead: boolean;
  maxSeedersForMinSeeders: number;
  canFreeleech: boolean;
  canPublic: boolean;
  canPrivate: boolean;
}

interface MirrorEvalContext {
  indexerSet: ReadonlySet<string> | null;
  facets: StructuredFacetFilters;
  minBytes: number | null;
  maxBytes: number | null;
}

function isMirrorSizeOk(
  m: JackettSearchResult,
  primary: JackettSearchResult,
  meta: CachedFacetMetadata,
  ctx: MirrorEvalContext
): boolean {
  const mMeta = m === primary ? meta : getResultFacetMetadata(m);
  if (
    ctx.facets.sizePreset !== null &&
    mMeta.sizePreset !== ctx.facets.sizePreset
  ) {
    return false;
  }
  if (ctx.minBytes !== null && mMeta.bytes < ctx.minBytes) return false;
  if (ctx.maxBytes !== null && mMeta.bytes > ctx.maxBytes) return false;
  return true;
}

function evaluateSingleMirror(
  result: MirrorEvaluation,
  m: JackettSearchResult,
  primary: JackettSearchResult,
  meta: CachedFacetMetadata,
  relFailCount: number,
  ctx: MirrorEvalContext
): void {
  const { facets } = ctx;
  const mSeeders = Number(m.Seeders) || 0;
  const mFreeleech = m.DownloadVolumeFactor === 0;
  const mTrackerType = normalizeMirrorTrackerType(m.TrackerType);
  const trackerTypeFilter = facets.trackerType ?? null;

  const failFl = facets.freeleechOnly && !mFreeleech;
  const failDead = facets.hideDead && mSeeders <= 0;
  const failMinS = facets.minSeeders !== null && mSeeders < facets.minSeeders;
  const failTt =
    trackerTypeFilter !== null && mTrackerType !== trackerTypeFilter;
  const fails =
    Number(failFl) + Number(failDead) + Number(failMinS) + Number(failTt);

  if (fails === 0) result.hasFullMirrorMatch = true;
  if (
    relFailCount !== 0 ||
    fails >= 2 ||
    !isMirrorSizeOk(m, primary, meta, ctx)
  )
    return;

  if (mSeeders > 0 && fails === Number(failDead)) result.canHideDead = true;
  if (fails === Number(failMinS) && mSeeders > result.maxSeedersForMinSeeders) {
    result.maxSeedersForMinSeeders = mSeeders;
  }
  if (mFreeleech && fails === Number(failFl)) result.canFreeleech = true;
  if (fails === Number(failTt)) {
    if (mTrackerType === "public") result.canPublic = true;
    else if (mTrackerType === "private") result.canPrivate = true;
  }
}

function evaluateMirrorsForItem(
  item: JackettSearchResult,
  primary: JackettSearchResult,
  meta: CachedFacetMetadata,
  relFailCount: number,
  ctx: MirrorEvalContext
): MirrorEvaluation {
  const result: MirrorEvaluation = {
    hasFullMirrorMatch: false,
    canHideDead: false,
    maxSeedersForMinSeeders: -1,
    canFreeleech: false,
    canPublic: false,
    canPrivate: false,
  };
  for (const m of getResultMirrors(item)) {
    if (!m || (ctx.indexerSet && !ctx.indexerSet.has(m.IndexerId))) continue;
    evaluateSingleMirror(result, m, primary, meta, relFailCount, ctx);
  }
  return result;
}

function applyMirrorCounts(
  counts: FacetMatchCounts,
  evalResult: MirrorEvaluation
): void {
  if (evalResult.canHideDead) counts.hideDead++;
  if (evalResult.maxSeedersForMinSeeders >= 0) {
    for (const preset of MIN_SEEDER_FACET_OPTIONS) {
      if (evalResult.maxSeedersForMinSeeders >= preset) {
        counts.minSeeders[preset]!++;
      }
    }
  }
  if (evalResult.canFreeleech) counts.freeleech++;
  if (evalResult.canPublic) counts.trackerType.public++;
  if (evalResult.canPrivate) counts.trackerType.private++;
}

function findReleaseDimensionFailures(
  activeReleaseDims: readonly (typeof RELEASE_FACET_DIMENSIONS)[number][],
  meta: CachedFacetMetadata,
  prepared: ReturnType<typeof prepareFacetFilters>,
  nowMs: number,
  inClient: boolean
): { failCount: number; soleFailDim: ReleaseFacetDimensionId | null } {
  let failCount = 0;
  let soleFailDim: ReleaseFacetDimensionId | null = null;
  for (const dim of activeReleaseDims) {
    if (!dim.matches(meta, prepared, nowMs, inClient)) {
      failCount++;
      soleFailDim = dim.id;
      if (failCount >= 2) break;
    }
  }
  return { failCount, soleFailDim };
}

export function computeFacetCounts(
  baseForFacets: JackettSearchResult[],
  facets: StructuredFacetFilters,
  selectedIndexerFilters: readonly string[],
  nowMs: number = Date.now(),
  context?: FacetMatchContext
): FacetMatchCounts {
  const counts = createEmptyFacetCounts();
  const prepared = prepareFacetFilters(facets, context);
  const activeReleaseDims = RELEASE_FACET_DIMENSIONS.filter((dim) =>
    dim.isActive(prepared)
  );
  const indexerSet =
    selectedIndexerFilters.length > 0 ? new Set(selectedIndexerFilters) : null;
  const trackerType = facets.trackerType ?? null;
  const hasMirrorFacetFilter = [
    facets.freeleechOnly,
    facets.hideDead,
    facets.minSeeders !== null,
    trackerType !== null,
  ].some(Boolean);
  const mirrorExtra = hasMirrorFacetFilter
    ? { hideDead: facets.hideDead, minSeeders: facets.minSeeders, trackerType }
    : undefined;
  const mirrorOpts: MirrorEvalContext = {
    indexerSet,
    facets,
    minBytes: prepared.minBytes,
    maxBytes: prepared.maxBytes,
  };

  for (const item of baseForFacets) {
    if (!item) continue;
    const promoted = hasMirrorFacetFilter
      ? promoteMatchingMirror(
          item,
          indexerSet ?? selectedIndexerFilters,
          facets.freeleechOnly,
          mirrorExtra
        )
      : item;
    const primary = promoted ?? item;
    const meta = getResultFacetMetadata(primary);
    if (!matchesHardReleaseConstraints(meta, prepared)) continue;

    const inClient = isResultInClient(item, context);
    const { failCount, soleFailDim } = findReleaseDimensionFailures(
      activeReleaseDims,
      meta,
      prepared,
      nowMs,
      inClient
    );
    if (failCount >= 2) continue;

    const mirrorEval = evaluateMirrorsForItem(
      item,
      primary,
      meta,
      failCount,
      mirrorOpts
    );

    if (failCount === 0) {
      applyMirrorCounts(counts, mirrorEval);
      if (!mirrorEval.hasFullMirrorMatch) continue;
      for (const dim of RELEASE_FACET_DIMENSIONS) {
        RELEASE_DIMENSION_INCREMENTERS[dim.id](counts, meta, nowMs, inClient);
      }
    } else if (
      mirrorEval.hasFullMirrorMatch &&
      soleFailDim &&
      soleFailDim !== "hideInClient"
    ) {
      RELEASE_DIMENSION_INCREMENTERS[soleFailDim](
        counts,
        meta,
        nowMs,
        inClient
      );
    }
  }

  return counts;
}
