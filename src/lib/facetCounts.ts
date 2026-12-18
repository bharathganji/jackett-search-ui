import type {
  JackettSearchResult,
  PublishAgePreset,
  SizePreset,
  StructuredFacetFilters,
  TrackerTypeFilter,
  TvPackMode,
} from "@/types/search";

import {
  BYTES_PER_GB,
  type FacetMatchContext,
  getResultFacetMetadata,
  isResultInClient,
  matchesPublishAge,
} from "./facetMatching";
import {
  getResultMirrors,
  normalizeMirrorTrackerType,
  promoteMatchingMirror,
} from "./mirrorGrouping";
import {
  RELEASE_AUDIO_OPTIONS,
  RELEASE_CODEC_OPTIONS,
  RELEASE_HDR_OPTIONS,
  RELEASE_QUALITY_OPTIONS,
  RELEASE_SOURCE_OPTIONS,
} from "./releaseParser";

export const QUALITY_FACET_OPTIONS = RELEASE_QUALITY_OPTIONS;
export const CODEC_FACET_OPTIONS = RELEASE_CODEC_OPTIONS;
export const SOURCE_FACET_OPTIONS = RELEASE_SOURCE_OPTIONS;
export const HDR_FACET_OPTIONS = RELEASE_HDR_OPTIONS;
export const AUDIO_FACET_OPTIONS = RELEASE_AUDIO_OPTIONS;
export const MIN_SEEDER_FACET_OPTIONS = [5, 20, 50] as const;
export const SIZE_FACET_OPTIONS: readonly SizePreset[] = [
  "lt2",
  "2to10",
  "gt10",
];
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
export const TV_MODE_FACET_OPTIONS: readonly TvPackMode[] = ["pack", "episode"];
export const TV_PACK_MODE_OPTIONS = TV_MODE_FACET_OPTIONS;

const DIM_SIZE_PRESET = 0;
const DIM_QUALITIES = 1;
const DIM_CODECS = 2;
const DIM_SOURCES = 3;
const DIM_HDR = 4;
const DIM_SEASONS = 5;
const DIM_TV_MODE = 6;
const DIM_AUDIO = 7;
const DIM_RELEASE_GROUPS = 8;
const DIM_PUBLISH_AGE = 9;
const DIM_HIDE_IN_CLIENT = 10;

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
  releaseGroups: Record<string, number>;
  publishAge: Record<PublishAgePreset, number>;
  trackerType: Record<TrackerTypeFilter, number>;
}

/**
 * Single-pass cross-filtered live facet counter over `baseForFacets`.
 * Evaluates release-level and mirror-level facets separately so multi-mirror
 * groups match conjunctive mirror filters (indexer, freeleech, hideDead,
 * minSeeders, trackerType) accurately across all mirrors of a group.
 */
export function computeFacetCounts(
  baseForFacets: JackettSearchResult[],
  facets: StructuredFacetFilters,
  selectedIndexerFilters: readonly string[],
  nowMs: number = Date.now(),
  context?: FacetMatchContext
): FacetMatchCounts {
  let hideDead = 0;
  let hideInClient = 0;
  const minSeeders: Record<number, number> = {};
  for (const preset of MIN_SEEDER_FACET_OPTIONS) minSeeders[preset] = 0;
  const sizePreset: Record<SizePreset, number> = {
    lt2: 0,
    "2to10": 0,
    gt10: 0,
  };
  const qualities: Record<string, number> = {};
  for (const q of QUALITY_FACET_OPTIONS) qualities[q] = 0;
  const codecs: Record<string, number> = {};
  for (const c of CODEC_FACET_OPTIONS) codecs[c] = 0;
  const sources: Record<string, number> = {};
  for (const s of SOURCE_FACET_OPTIONS) sources[s] = 0;
  const hdr: Record<string, number> = {};
  for (const h of HDR_FACET_OPTIONS) hdr[h] = 0;
  let freeleech = 0;
  const seasons: Record<number, number> = {};
  const tvMode: Record<TvPackMode, number> = { pack: 0, episode: 0 };
  const audio: Record<string, number> = {};
  for (const a of AUDIO_FACET_OPTIONS) audio[a] = 0;
  const releaseGroups: Record<string, number> = {};
  const publishAge: Record<PublishAgePreset, number> = {
    "24h": 0,
    "7d": 0,
    "30d": 0,
    "1y": 0,
  };
  const trackerType: Record<TrackerTypeFilter, number> = {
    public: 0,
    private: 0,
  };

  const indexerSet =
    selectedIndexerFilters.length > 0 ? new Set(selectedIndexerFilters) : null;
  const checkHideDead = facets.hideDead;
  const checkHideInClient = Boolean(facets.hideInClient);
  const minSeedersFilter = facets.minSeeders;
  const sizePresetFilter = facets.sizePreset;
  const minBytesFilter =
    facets.minGB !== null && facets.minGB !== undefined
      ? facets.minGB * BYTES_PER_GB
      : null;
  const maxBytesFilter =
    facets.maxGB !== null && facets.maxGB !== undefined
      ? facets.maxGB * BYTES_PER_GB
      : null;
  const qualityFilters = facets.qualities;
  const codecFilters = facets.codecs;
  const sourceFilters = facets.sources ?? [];
  const hdrFilters = facets.hdr ?? [];
  const yearFilter = facets.year;
  const freeleechFilter = facets.freeleechOnly;
  const seasonFilters = facets.seasons ?? [];
  const tvModeFilter = facets.tvMode ?? null;
  const audioFilters = facets.audio ?? [];
  const groupFiltersLower = (facets.releaseGroups ?? []).map((g) =>
    g.trim().toLowerCase()
  );
  const publishAgeFilter = facets.publishAge ?? null;
  const trackerTypeFilter = facets.trackerType ?? null;
  const hasMirrorFacetFilter =
    freeleechFilter ||
    checkHideDead ||
    minSeedersFilter !== null ||
    trackerTypeFilter !== null;
  const mirrorExtra = hasMirrorFacetFilter
    ? {
        hideDead: checkHideDead,
        minSeeders: minSeedersFilter,
        trackerType: trackerTypeFilter,
      }
    : undefined;

  for (let i = 0; i < baseForFacets.length; i++) {
    const item = baseForFacets[i];
    if (!item) continue;

    const promotedForActive = hasMirrorFacetFilter
      ? promoteMatchingMirror(
          item,
          indexerSet ?? selectedIndexerFilters,
          freeleechFilter,
          mirrorExtra
        )
      : item;
    const meta = getResultFacetMetadata(promotedForActive ?? item);

    // Hard release-level constraints (not cross-filtered into chip counts)
    if (yearFilter !== null && meta.year !== yearFilter) continue;
    if (minBytesFilter !== null && meta.bytes < minBytesFilter) continue;
    if (maxBytesFilter !== null && meta.bytes > maxBytesFilter) continue;

    const inClient = isResultInClient(item, context);

    let relFailCount = 0;
    let relSoleFailDim = -1;
    const recordRelFail = (dim: number) => {
      relFailCount++;
      relSoleFailDim = dim;
    };

    if (sizePresetFilter !== null && meta.sizePreset !== sizePresetFilter) {
      recordRelFail(DIM_SIZE_PRESET);
    }
    if (
      relFailCount < 2 &&
      qualityFilters.length > 0 &&
      !qualityFilters.some((q) => meta.qualities.has(q))
    ) {
      recordRelFail(DIM_QUALITIES);
    }
    if (
      relFailCount < 2 &&
      codecFilters.length > 0 &&
      !codecFilters.some((c) => meta.codecs.has(c))
    ) {
      recordRelFail(DIM_CODECS);
    }
    if (
      relFailCount < 2 &&
      sourceFilters.length > 0 &&
      (!meta.source || !sourceFilters.includes(meta.source))
    ) {
      recordRelFail(DIM_SOURCES);
    }
    if (
      relFailCount < 2 &&
      hdrFilters.length > 0 &&
      !hdrFilters.some((h) => meta.hdr.includes(h))
    ) {
      recordRelFail(DIM_HDR);
    }
    if (
      relFailCount < 2 &&
      seasonFilters.length > 0 &&
      (meta.seasonNumber === null || !seasonFilters.includes(meta.seasonNumber))
    ) {
      recordRelFail(DIM_SEASONS);
    }
    if (relFailCount < 2 && tvModeFilter !== null) {
      const ok = tvModeFilter === "pack" ? meta.isSeasonPack : meta.isEpisode;
      if (!ok) recordRelFail(DIM_TV_MODE);
    }
    if (
      relFailCount < 2 &&
      audioFilters.length > 0 &&
      (!meta.audio || !audioFilters.includes(meta.audio))
    ) {
      recordRelFail(DIM_AUDIO);
    }
    if (
      relFailCount < 2 &&
      groupFiltersLower.length > 0 &&
      (!meta.releaseGroupLower ||
        !groupFiltersLower.includes(meta.releaseGroupLower))
    ) {
      recordRelFail(DIM_RELEASE_GROUPS);
    }
    if (
      relFailCount < 2 &&
      publishAgeFilter !== null &&
      !matchesPublishAge(meta.publishTimestamp, publishAgeFilter, nowMs)
    ) {
      recordRelFail(DIM_PUBLISH_AGE);
    }
    if (relFailCount < 2 && checkHideInClient && inClient) {
      recordRelFail(DIM_HIDE_IN_CLIENT);
    }

    if (relFailCount >= 2) continue;

    // Single pass over mirrors of this release to evaluate mirror-level criteria conjunctively
    const mirrors = getResultMirrors(item);
    let hasFullMirrorMatch = false;
    let canHideDead = false;
    let maxSeedersForMinSeeders = -1;
    let canFreeleech = false;
    let canPublic = false;
    let canPrivate = false;

    for (let mIdx = 0; mIdx < mirrors.length; mIdx++) {
      const m = mirrors[mIdx];
      if (!m) continue;
      if (indexerSet && !indexerSet.has(m.IndexerId)) continue;

      const mSeeders = Number(m.Seeders) || 0;
      const mAlive = mSeeders > 0;
      const mFreeleech = m.DownloadVolumeFactor === 0;
      const mTrackerType = normalizeMirrorTrackerType(m.TrackerType);

      const failFl = freeleechFilter && !mFreeleech;
      const failDead = checkHideDead && !mAlive;
      const failMinS = minSeedersFilter !== null && mSeeders < minSeedersFilter;
      const failTT =
        trackerTypeFilter !== null && mTrackerType !== trackerTypeFilter;

      if (!failFl && !failDead && !failMinS && !failTT) {
        hasFullMirrorMatch = true;
      }

      if (relFailCount === 0) {
        const mMeta =
          m === (promotedForActive ?? item) ? meta : getResultFacetMetadata(m);
        const mirrorSizeOk =
          (sizePresetFilter === null ||
            mMeta.sizePreset === sizePresetFilter) &&
          (minBytesFilter === null || mMeta.bytes >= minBytesFilter) &&
          (maxBytesFilter === null || mMeta.bytes <= maxBytesFilter);
        if (mirrorSizeOk) {
          if (mAlive && !failFl && !failMinS && !failTT) {
            canHideDead = true;
          }
          if (
            !failFl &&
            !failDead &&
            !failTT &&
            mSeeders > maxSeedersForMinSeeders
          ) {
            maxSeedersForMinSeeders = mSeeders;
          }
          if (mFreeleech && !failDead && !failMinS && !failTT) {
            canFreeleech = true;
          }
          if (!failFl && !failDead && !failMinS) {
            if (mTrackerType === "public") canPublic = true;
            else if (mTrackerType === "private") canPrivate = true;
          }
        }
      }
    }

    if (relFailCount === 0) {
      if (canHideDead) hideDead++;
      if (maxSeedersForMinSeeders >= 0) {
        for (const preset of MIN_SEEDER_FACET_OPTIONS) {
          if (maxSeedersForMinSeeders >= preset) minSeeders[preset]!++;
        }
      }
      if (canFreeleech) freeleech++;
      if (canPublic) trackerType.public++;
      if (canPrivate) trackerType.private++;

      if (!hasFullMirrorMatch) continue;

      sizePreset[meta.sizePreset]++;
      for (const q of QUALITY_FACET_OPTIONS) {
        if (meta.qualities.has(q)) qualities[q]!++;
      }
      for (const c of CODEC_FACET_OPTIONS) {
        if (meta.codecs.has(c)) codecs[c]!++;
      }
      if (meta.source && sources[meta.source] !== undefined) {
        sources[meta.source]!++;
      }
      for (const h of HDR_FACET_OPTIONS) {
        if (meta.hdr.includes(h)) hdr[h]!++;
      }
      if (meta.seasonNumber !== null) {
        seasons[meta.seasonNumber] = (seasons[meta.seasonNumber] ?? 0) + 1;
      }
      if (meta.isSeasonPack) tvMode.pack++;
      if (meta.isEpisode) tvMode.episode++;
      if (meta.audio && audio[meta.audio] !== undefined) {
        audio[meta.audio]!++;
      }
      if (meta.releaseGroup) {
        releaseGroups[meta.releaseGroup] =
          (releaseGroups[meta.releaseGroup] ?? 0) + 1;
      }
      for (const preset of PUBLISH_AGE_FACET_OPTIONS) {
        if (matchesPublishAge(meta.publishTimestamp, preset, nowMs)) {
          publishAge[preset]++;
        }
      }
      if (!inClient) hideInClient++;
    } else if (hasFullMirrorMatch) {
      switch (relSoleFailDim) {
        case DIM_SIZE_PRESET:
          sizePreset[meta.sizePreset]++;
          break;
        case DIM_QUALITIES:
          for (const q of QUALITY_FACET_OPTIONS) {
            if (meta.qualities.has(q)) qualities[q]!++;
          }
          break;
        case DIM_CODECS:
          for (const c of CODEC_FACET_OPTIONS) {
            if (meta.codecs.has(c)) codecs[c]!++;
          }
          break;
        case DIM_SOURCES:
          if (meta.source && sources[meta.source] !== undefined) {
            sources[meta.source]!++;
          }
          break;
        case DIM_HDR:
          for (const h of HDR_FACET_OPTIONS) {
            if (meta.hdr.includes(h)) hdr[h]!++;
          }
          break;
        case DIM_SEASONS:
          if (meta.seasonNumber !== null) {
            seasons[meta.seasonNumber] = (seasons[meta.seasonNumber] ?? 0) + 1;
          }
          break;
        case DIM_TV_MODE:
          if (meta.isSeasonPack) tvMode.pack++;
          if (meta.isEpisode) tvMode.episode++;
          break;
        case DIM_AUDIO:
          if (meta.audio && audio[meta.audio] !== undefined) {
            audio[meta.audio]!++;
          }
          break;
        case DIM_RELEASE_GROUPS:
          if (meta.releaseGroup) {
            releaseGroups[meta.releaseGroup] =
              (releaseGroups[meta.releaseGroup] ?? 0) + 1;
          }
          break;
        case DIM_PUBLISH_AGE:
          for (const preset of PUBLISH_AGE_FACET_OPTIONS) {
            if (matchesPublishAge(meta.publishTimestamp, preset, nowMs)) {
              publishAge[preset]++;
            }
          }
          break;
        default:
          break;
      }
    }
  }

  return {
    hideDead,
    hideInClient,
    minSeeders,
    sizePreset,
    qualities,
    codecs,
    sources,
    hdr,
    freeleech,
    seasons,
    tvMode,
    audio,
    releaseGroups,
    publishAge,
    trackerType,
  };
}
