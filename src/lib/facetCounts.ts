import type {
  JackettSearchResult,
  PublishAgePreset,
  SizePreset,
  StructuredFacetFilters,
  TrackerTypeFilter,
  TvPackMode,
} from "@/types/search";

import {
  RELEASE_AUDIO_OPTIONS,
  RELEASE_CODEC_OPTIONS,
  RELEASE_HDR_OPTIONS,
  RELEASE_QUALITY_OPTIONS,
  RELEASE_SOURCE_OPTIONS,
} from "./releaseParser";
import {
  getResultFacetMetadata,
  matchesPublishAge,
  matchesStructuredFacets,
  promoteMatchingMirror,
} from "./searchUtils";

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

const DIM_HIDE_DEAD = 0;
const DIM_MIN_SEEDERS = 1;
const DIM_SIZE_PRESET = 2;
const DIM_QUALITIES = 3;
const DIM_CODECS = 4;
const DIM_SOURCES = 5;
const DIM_HDR = 6;
const DIM_FREELEECH = 7;
const DIM_SEASONS = 8;
const DIM_TV_MODE = 9;
const DIM_AUDIO = 10;
const DIM_RELEASE_GROUPS = 11;
const DIM_PUBLISH_AGE = 12;
const DIM_TRACKER_TYPE = 13;

export interface FacetMatchCounts {
  hideDead: number;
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
 */
export function computeFacetCounts(
  baseForFacets: JackettSearchResult[],
  facets: StructuredFacetFilters,
  selectedIndexerFilters: readonly string[],
  nowMs: number = Date.now()
): FacetMatchCounts {
  let hideDead = 0;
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
  const minSeedersFilter = facets.minSeeders;
  const sizePresetFilter = facets.sizePreset;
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
    g.toLowerCase()
  );
  const publishAgeFilter = facets.publishAge ?? null;
  const trackerTypeFilter = facets.trackerType ?? null;

  const freeleechCandidateFacets: StructuredFacetFilters | null =
    indexerSet && !freeleechFilter ? { ...facets, freeleechOnly: true } : null;

  for (let i = 0; i < baseForFacets.length; i++) {
    const item = baseForFacets[i];
    if (!item) continue;

    let evalItem = item;
    if (freeleechFilter && indexerSet) {
      const promoted = promoteMatchingMirror(item, indexerSet, true);
      if (!promoted) continue;
      evalItem = promoted;
    }

    const meta = getResultFacetMetadata(evalItem);

    if (yearFilter !== null && meta.year !== yearFilter) {
      if (freeleechCandidateFacets && meta.hasFreeleech) {
        const flPromoted = promoteMatchingMirror(item, indexerSet!, true);
        if (
          flPromoted &&
          flPromoted !== item &&
          matchesStructuredFacets(flPromoted, freeleechCandidateFacets, nowMs)
        ) {
          freeleech++;
        }
      }
      continue;
    }

    let failCount = 0;
    let soleFailDim = -1;

    const recordFail = (dim: number) => {
      failCount++;
      soleFailDim = dim;
    };

    if (checkHideDead && meta.seeders <= 0) recordFail(DIM_HIDE_DEAD);
    if (
      failCount < 2 &&
      minSeedersFilter !== null &&
      meta.seeders < minSeedersFilter
    ) {
      recordFail(DIM_MIN_SEEDERS);
    }
    if (
      failCount < 2 &&
      sizePresetFilter !== null &&
      meta.sizePreset !== sizePresetFilter
    ) {
      recordFail(DIM_SIZE_PRESET);
    }
    if (
      failCount < 2 &&
      qualityFilters.length > 0 &&
      !qualityFilters.some((q) => meta.qualities.has(q))
    ) {
      recordFail(DIM_QUALITIES);
    }
    if (
      failCount < 2 &&
      codecFilters.length > 0 &&
      !codecFilters.some((c) => meta.codecs.has(c))
    ) {
      recordFail(DIM_CODECS);
    }
    if (
      failCount < 2 &&
      sourceFilters.length > 0 &&
      (!meta.source || !sourceFilters.includes(meta.source))
    ) {
      recordFail(DIM_SOURCES);
    }
    if (
      failCount < 2 &&
      hdrFilters.length > 0 &&
      !hdrFilters.some((h) => meta.hdr.includes(h))
    ) {
      recordFail(DIM_HDR);
    }
    if (failCount < 2 && freeleechFilter && !meta.hasFreeleech) {
      recordFail(DIM_FREELEECH);
    }
    if (
      failCount < 2 &&
      seasonFilters.length > 0 &&
      (meta.seasonNumber === null || !seasonFilters.includes(meta.seasonNumber))
    ) {
      recordFail(DIM_SEASONS);
    }
    if (failCount < 2 && tvModeFilter !== null) {
      const ok = tvModeFilter === "pack" ? meta.isSeasonPack : meta.isEpisode;
      if (!ok) recordFail(DIM_TV_MODE);
    }
    if (
      failCount < 2 &&
      audioFilters.length > 0 &&
      (!meta.audio || !audioFilters.includes(meta.audio))
    ) {
      recordFail(DIM_AUDIO);
    }
    if (
      failCount < 2 &&
      groupFiltersLower.length > 0 &&
      (!meta.releaseGroupLower ||
        !groupFiltersLower.includes(meta.releaseGroupLower))
    ) {
      recordFail(DIM_RELEASE_GROUPS);
    }
    if (
      failCount < 2 &&
      publishAgeFilter !== null &&
      !matchesPublishAge(meta.publishTimestamp, publishAgeFilter, nowMs)
    ) {
      recordFail(DIM_PUBLISH_AGE);
    }
    if (
      failCount < 2 &&
      trackerTypeFilter !== null &&
      meta.trackerType !== trackerTypeFilter
    ) {
      recordFail(DIM_TRACKER_TYPE);
    }

    if (failCount >= 2) {
      if (freeleechCandidateFacets && meta.hasFreeleech) {
        const flPromoted = promoteMatchingMirror(item, indexerSet!, true);
        if (
          flPromoted &&
          flPromoted !== item &&
          matchesStructuredFacets(flPromoted, freeleechCandidateFacets, nowMs)
        ) {
          freeleech++;
        }
      }
      continue;
    }

    const incMinSeeders = () => {
      for (const preset of MIN_SEEDER_FACET_OPTIONS) {
        if (meta.seeders >= preset) minSeeders[preset]!++;
      }
    };
    const incQualities = () => {
      for (const q of QUALITY_FACET_OPTIONS) {
        if (meta.qualities.has(q)) qualities[q]!++;
      }
    };
    const incCodecs = () => {
      for (const c of CODEC_FACET_OPTIONS) {
        if (meta.codecs.has(c)) codecs[c]!++;
      }
    };
    const incSources = () => {
      if (meta.source && sources[meta.source] !== undefined) {
        sources[meta.source]!++;
      }
    };
    const incHdr = () => {
      for (const h of HDR_FACET_OPTIONS) {
        if (meta.hdr.includes(h)) hdr[h]!++;
      }
    };
    const incSeasons = () => {
      if (meta.seasonNumber !== null) {
        seasons[meta.seasonNumber] = (seasons[meta.seasonNumber] ?? 0) + 1;
      }
    };
    const incTvMode = () => {
      if (meta.isSeasonPack) tvMode.pack++;
      if (meta.isEpisode) tvMode.episode++;
    };
    const incAudio = () => {
      if (meta.audio && audio[meta.audio] !== undefined) {
        audio[meta.audio]!++;
      }
    };
    const incGroup = () => {
      if (meta.releaseGroup) {
        releaseGroups[meta.releaseGroup] =
          (releaseGroups[meta.releaseGroup] ?? 0) + 1;
      }
    };
    const incPublishAge = () => {
      for (const preset of PUBLISH_AGE_FACET_OPTIONS) {
        if (matchesPublishAge(meta.publishTimestamp, preset, nowMs)) {
          publishAge[preset]++;
        }
      }
    };
    const incTrackerType = () => {
      if (meta.trackerType === "public" || meta.trackerType === "private") {
        trackerType[meta.trackerType]++;
      }
    };

    if (failCount === 0) {
      if (meta.seeders > 0) hideDead++;
      incMinSeeders();
      sizePreset[meta.sizePreset]++;
      incQualities();
      incCodecs();
      incSources();
      incHdr();
      incSeasons();
      incTvMode();
      incAudio();
      incGroup();
      incPublishAge();
      incTrackerType();

      if (freeleechFilter) {
        freeleech++;
      } else if (!indexerSet) {
        if (meta.hasFreeleech) freeleech++;
      } else if (meta.hasFreeleech && freeleechCandidateFacets) {
        const flPromoted = promoteMatchingMirror(item, indexerSet, true);
        if (flPromoted === item) {
          freeleech++;
        } else if (
          flPromoted &&
          matchesStructuredFacets(flPromoted, freeleechCandidateFacets, nowMs)
        ) {
          freeleech++;
        }
      }
    } else {
      switch (soleFailDim) {
        case DIM_MIN_SEEDERS:
          incMinSeeders();
          break;
        case DIM_SIZE_PRESET:
          sizePreset[meta.sizePreset]++;
          break;
        case DIM_QUALITIES:
          incQualities();
          break;
        case DIM_CODECS:
          incCodecs();
          break;
        case DIM_SOURCES:
          incSources();
          break;
        case DIM_HDR:
          incHdr();
          break;
        case DIM_SEASONS:
          incSeasons();
          break;
        case DIM_TV_MODE:
          incTvMode();
          break;
        case DIM_AUDIO:
          incAudio();
          break;
        case DIM_RELEASE_GROUPS:
          incGroup();
          break;
        case DIM_PUBLISH_AGE:
          incPublishAge();
          break;
        case DIM_TRACKER_TYPE:
          incTrackerType();
          break;
        default:
          break;
      }

      if (freeleechCandidateFacets && meta.hasFreeleech) {
        const flPromoted = promoteMatchingMirror(item, indexerSet!, true);
        if (
          flPromoted &&
          flPromoted !== item &&
          matchesStructuredFacets(flPromoted, freeleechCandidateFacets, nowMs)
        ) {
          freeleech++;
        }
      }
    }
  }

  return {
    hideDead,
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
