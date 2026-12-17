import type {
  JackettSearchResult,
  SizePreset,
  StructuredFacetFilters,
} from "@/types/search";

import {
  getResultFacetMetadata,
  matchesStructuredFacets,
  promoteMatchingMirror,
} from "./searchUtils";

export const QUALITY_FACET_OPTIONS = ["2160p", "1080p", "720p"] as const;
export const CODEC_FACET_OPTIONS = ["HEVC", "x264", "REMUX"] as const;
export const SOURCE_FACET_OPTIONS = [
  "BluRay",
  "WEB-DL",
  "WEBRip",
  "HDTV",
] as const;
export const HDR_FACET_OPTIONS = ["DV", "HDR10+", "HDR"] as const;
export const MIN_SEEDER_FACET_OPTIONS = [5, 20, 50] as const;
export const SIZE_FACET_OPTIONS: readonly SizePreset[] = [
  "lt2",
  "2to10",
  "gt10",
];

const DIM_HIDE_DEAD = 0;
const DIM_MIN_SEEDERS = 1;
const DIM_SIZE_PRESET = 2;
const DIM_QUALITIES = 3;
const DIM_CODECS = 4;
const DIM_SOURCES = 5;
const DIM_HDR = 6;
const DIM_FREELEECH = 7;

export interface FacetMatchCounts {
  hideDead: number;
  minSeeders: Record<number, number>;
  sizePreset: Record<SizePreset, number>;
  qualities: Record<string, number>;
  codecs: Record<string, number>;
  sources: Record<string, number>;
  hdr: Record<string, number>;
  freeleech: number;
}

/**
 * Single-pass cross-filtered live facet counter over `baseForFacets`.
 * Evaluates each item's active facet dimensions once:
 * - 0 failing dimensions: increments matching option counters across all facet groups.
 * - 1 failing dimension: increments matching option counters only for that failing dimension.
 * - 2+ failing dimensions: skipped (with cross-mirror freeleech edge case preserved).
 */
export function computeFacetCounts(
  baseForFacets: JackettSearchResult[],
  facets: StructuredFacetFilters,
  selectedIndexerFilters: readonly string[]
): FacetMatchCounts {
  let hideDead = 0;
  const minSeeders: Record<number, number> = {};
  for (let i = 0; i < MIN_SEEDER_FACET_OPTIONS.length; i++) {
    minSeeders[MIN_SEEDER_FACET_OPTIONS[i]!] = 0;
  }
  const sizePreset: Record<SizePreset, number> = {
    lt2: 0,
    "2to10": 0,
    gt10: 0,
  };
  const qualities: Record<string, number> = {};
  for (let i = 0; i < QUALITY_FACET_OPTIONS.length; i++) {
    qualities[QUALITY_FACET_OPTIONS[i]!] = 0;
  }
  const codecs: Record<string, number> = {};
  for (let i = 0; i < CODEC_FACET_OPTIONS.length; i++) {
    codecs[CODEC_FACET_OPTIONS[i]!] = 0;
  }
  const sources: Record<string, number> = {};
  for (let i = 0; i < SOURCE_FACET_OPTIONS.length; i++) {
    sources[SOURCE_FACET_OPTIONS[i]!] = 0;
  }
  const hdr: Record<string, number> = {};
  for (let i = 0; i < HDR_FACET_OPTIONS.length; i++) {
    hdr[HDR_FACET_OPTIONS[i]!] = 0;
  }
  let freeleech = 0;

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

    // Evaluate fixed filter (year) first
    if (yearFilter !== null && meta.year !== yearFilter) {
      if (freeleechCandidateFacets && meta.hasFreeleech) {
        const flPromoted = promoteMatchingMirror(item, indexerSet!, true);
        if (
          flPromoted &&
          flPromoted !== item &&
          matchesStructuredFacets(flPromoted, freeleechCandidateFacets)
        ) {
          freeleech++;
        }
      }
      continue;
    }

    // Count failing active dimensions across the 8 overridable facet groups
    let failCount = 0;
    let soleFailDim = -1;

    if (checkHideDead && meta.seeders <= 0) {
      failCount++;
      soleFailDim = DIM_HIDE_DEAD;
    }

    if (minSeedersFilter !== null && meta.seeders < minSeedersFilter) {
      failCount++;
      soleFailDim = DIM_MIN_SEEDERS;
    }

    if (
      failCount < 2 &&
      sizePresetFilter !== null &&
      meta.sizePreset !== sizePresetFilter
    ) {
      failCount++;
      soleFailDim = DIM_SIZE_PRESET;
    }

    if (failCount < 2 && qualityFilters.length > 0) {
      let matched = false;
      for (let j = 0; j < qualityFilters.length; j++) {
        if (meta.qualities.has(qualityFilters[j]!)) {
          matched = true;
          break;
        }
      }
      if (!matched) {
        failCount++;
        soleFailDim = DIM_QUALITIES;
      }
    }

    if (failCount < 2 && codecFilters.length > 0) {
      let matched = false;
      for (let j = 0; j < codecFilters.length; j++) {
        if (meta.codecs.has(codecFilters[j]!)) {
          matched = true;
          break;
        }
      }
      if (!matched) {
        failCount++;
        soleFailDim = DIM_CODECS;
      }
    }

    if (failCount < 2 && sourceFilters.length > 0) {
      if (!meta.source || !sourceFilters.includes(meta.source)) {
        failCount++;
        soleFailDim = DIM_SOURCES;
      }
    }

    if (failCount < 2 && hdrFilters.length > 0) {
      let matched = false;
      for (let j = 0; j < hdrFilters.length; j++) {
        if (meta.hdr.includes(hdrFilters[j]!)) {
          matched = true;
          break;
        }
      }
      if (!matched) {
        failCount++;
        soleFailDim = DIM_HDR;
      }
    }

    if (failCount < 2 && freeleechFilter && !meta.hasFreeleech) {
      failCount++;
      soleFailDim = DIM_FREELEECH;
    }

    // Skip items with 2+ failing active dimensions (no single override can make them match)
    if (failCount >= 2) {
      if (freeleechCandidateFacets && meta.hasFreeleech) {
        const flPromoted = promoteMatchingMirror(item, indexerSet!, true);
        if (
          flPromoted &&
          flPromoted !== item &&
          matchesStructuredFacets(flPromoted, freeleechCandidateFacets)
        ) {
          freeleech++;
        }
      }
      continue;
    }

    if (failCount === 0) {
      if (meta.seeders > 0) {
        hideDead++;
      }
      for (let j = 0; j < MIN_SEEDER_FACET_OPTIONS.length; j++) {
        const preset = MIN_SEEDER_FACET_OPTIONS[j]!;
        if (meta.seeders >= preset) {
          minSeeders[preset]!++;
        }
      }
      sizePreset[meta.sizePreset]++;
      for (let j = 0; j < QUALITY_FACET_OPTIONS.length; j++) {
        const q = QUALITY_FACET_OPTIONS[j]!;
        if (meta.qualities.has(q)) {
          qualities[q]!++;
        }
      }
      for (let j = 0; j < CODEC_FACET_OPTIONS.length; j++) {
        const c = CODEC_FACET_OPTIONS[j]!;
        if (meta.codecs.has(c)) {
          codecs[c]!++;
        }
      }
      if (meta.source && sources[meta.source] !== undefined) {
        sources[meta.source]!++;
      }
      for (let j = 0; j < HDR_FACET_OPTIONS.length; j++) {
        const h = HDR_FACET_OPTIONS[j]!;
        if (meta.hdr.includes(h)) {
          hdr[h]!++;
        }
      }
      if (freeleechFilter) {
        freeleech++;
      } else if (!indexerSet) {
        if (meta.hasFreeleech) {
          freeleech++;
        }
      } else if (meta.hasFreeleech && freeleechCandidateFacets) {
        const flPromoted = promoteMatchingMirror(item, indexerSet, true);
        if (flPromoted === item) {
          freeleech++;
        } else if (
          flPromoted &&
          matchesStructuredFacets(flPromoted, freeleechCandidateFacets)
        ) {
          freeleech++;
        }
      }
    } else {
      // Exactly 1 failing active dimension: only overriding that dimension can satisfy all filters
      switch (soleFailDim) {
        case DIM_MIN_SEEDERS:
          for (let j = 0; j < MIN_SEEDER_FACET_OPTIONS.length; j++) {
            const preset = MIN_SEEDER_FACET_OPTIONS[j]!;
            if (meta.seeders >= preset) {
              minSeeders[preset]!++;
            }
          }
          break;
        case DIM_SIZE_PRESET:
          sizePreset[meta.sizePreset]++;
          break;
        case DIM_QUALITIES:
          for (let j = 0; j < QUALITY_FACET_OPTIONS.length; j++) {
            const q = QUALITY_FACET_OPTIONS[j]!;
            if (meta.qualities.has(q)) {
              qualities[q]!++;
            }
          }
          break;
        case DIM_CODECS:
          for (let j = 0; j < CODEC_FACET_OPTIONS.length; j++) {
            const c = CODEC_FACET_OPTIONS[j]!;
            if (meta.codecs.has(c)) {
              codecs[c]!++;
            }
          }
          break;
        case DIM_SOURCES:
          if (meta.source && sources[meta.source] !== undefined) {
            sources[meta.source]!++;
          }
          break;
        case DIM_HDR:
          for (let j = 0; j < HDR_FACET_OPTIONS.length; j++) {
            const h = HDR_FACET_OPTIONS[j]!;
            if (meta.hdr.includes(h)) {
              hdr[h]!++;
            }
          }
          break;
        default:
          break;
      }

      // Cross-mirror edge case: when freeleechOnly is false and indexer filters are active,
      // a different freeleech mirror might satisfy the failing dimension (e.g. seeders/size).
      if (freeleechCandidateFacets && meta.hasFreeleech) {
        const flPromoted = promoteMatchingMirror(item, indexerSet!, true);
        if (
          flPromoted &&
          flPromoted !== item &&
          matchesStructuredFacets(flPromoted, freeleechCandidateFacets)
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
  };
}
