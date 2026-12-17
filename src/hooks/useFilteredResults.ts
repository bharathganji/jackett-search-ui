import { useMemo } from "react";

import {
  DEFAULT_FACET_FILTERS,
  DEFAULT_QUALITY_PRESET,
  type JackettSearchResult,
  type QualityPresetId,
  type StructuredFacetFilters,
} from "@/types/search";

import {
  AUDIO_FACET_OPTIONS,
  CODEC_FACET_OPTIONS,
  type FacetMatchCounts,
  HDR_FACET_OPTIONS,
  MIN_SEEDER_FACET_OPTIONS,
  PUBLISH_AGE_FACET_OPTIONS,
  QUALITY_FACET_OPTIONS,
  SIZE_FACET_OPTIONS,
  SOURCE_FACET_OPTIONS,
  TRACKER_TYPE_FACET_OPTIONS,
  TV_PACK_MODE_OPTIONS,
  computeFacetCounts,
} from "../lib/facetCounts";
import { sortByQualityPreset } from "../lib/qualityProfiles";
import {
  advancedFuzzySearch,
  compareSearchResults,
  getEffectiveResultYear,
  getResultFacetMetadata,
  getResultMirrors,
  hasActiveFacetFilters,
  isTvResult,
  isVideoLikeResult,
  matchesStructuredFacets,
  promoteMatchingMirror,
  registerRelevanceClone,
} from "../lib/searchUtils";
import type { SortField } from "./useUrlSearchState";

export {
  AUDIO_FACET_OPTIONS,
  CODEC_FACET_OPTIONS,
  HDR_FACET_OPTIONS,
  MIN_SEEDER_FACET_OPTIONS,
  PUBLISH_AGE_FACET_OPTIONS,
  QUALITY_FACET_OPTIONS,
  SIZE_FACET_OPTIONS,
  SOURCE_FACET_OPTIONS,
  TRACKER_TYPE_FACET_OPTIONS,
  TV_PACK_MODE_OPTIONS,
  type FacetMatchCounts,
};

interface UseFilteredResultsProps {
  results: JackettSearchResult[];
  filter: string;
  searchQuery: string;
  selectedIndexerFilters: string[];
  sortField: SortField;
  sortDirection: "asc" | "desc";
  facets?: StructuredFacetFilters;
  qualityPreset?: QualityPresetId;
}

export function useFilteredResults({
  results,
  filter,
  searchQuery,
  selectedIndexerFilters,
  sortField,
  sortDirection,
  facets = DEFAULT_FACET_FILTERS,
  qualityPreset = DEFAULT_QUALITY_PRESET,
}: UseFilteredResultsProps) {
  const {
    availableYears,
    hasFreeleech,
    hasVideoFacets,
    hasTvResults,
    availableSeasons,
    availableAudio,
    availableReleaseGroups,
    hasTrackerTypes,
  } = useMemo(() => {
    const years = new Set<number>();
    const seasons = new Set<number>();
    const audioSet = new Set<string>();
    const groupCounts = new Map<string, { label: string; count: number }>();
    let freeleech = false;
    let videoLike = false;
    let tvLike = false;
    let trackerTypes = false;

    for (const r of results) {
      const y = getEffectiveResultYear(r);
      if (y !== null) years.add(y);
      if (
        !freeleech &&
        getResultMirrors(r).some((m) => m.DownloadVolumeFactor === 0)
      ) {
        freeleech = true;
      }
      if (!videoLike && isVideoLikeResult(r)) {
        videoLike = true;
      }
      if (!tvLike && isTvResult(r)) {
        tvLike = true;
      }
      const meta = getResultFacetMetadata(r);
      if (meta.seasonNumber !== null) {
        seasons.add(meta.seasonNumber);
      }
      if (meta.audio) {
        audioSet.add(meta.audio);
      }
      if (meta.releaseGroup && meta.releaseGroupLower) {
        const existing = groupCounts.get(meta.releaseGroupLower);
        if (existing) {
          existing.count += 1;
        } else {
          groupCounts.set(meta.releaseGroupLower, {
            label: meta.releaseGroup,
            count: 1,
          });
        }
      }
      if (!trackerTypes && meta.trackerType !== null) {
        trackerTypes = true;
      }
    }

    const sortedGroups = Array.from(groupCounts.values())
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
      .slice(0, 30)
      .map((entry) => entry.label);

    return {
      availableYears: Array.from(years).sort((a, b) => b - a),
      hasFreeleech: freeleech,
      hasVideoFacets: videoLike,
      hasTvResults: tvLike,
      availableSeasons: Array.from(seasons).sort((a, b) => a - b),
      availableAudio: AUDIO_FACET_OPTIONS.filter((opt) => audioSet.has(opt)),
      availableReleaseGroups: sortedGroups,
      hasTrackerTypes: trackerTypes,
    };
  }, [results]);

  // Base set after indexer mirror promotion & text/fuzzy filter (before structured facets).
  // Runs advancedFuzzySearch once for both empty and non-empty filters so Relevance scores
  // are computed once and Fuse.js singleton cache is never thrashed by facet filtering.
  const baseForFacets = useMemo(() => {
    let processed = results;

    if (selectedIndexerFilters.length > 0) {
      const indexerSet = new Set(selectedIndexerFilters);
      const promoted: JackettSearchResult[] = [];
      for (let i = 0; i < processed.length; i++) {
        const r = processed[i];
        if (!r) continue;
        const match = promoteMatchingMirror(r, indexerSet, false);
        if (match) promoted.push(match);
      }
      processed = promoted;
    }

    return advancedFuzzySearch(processed, filter, searchQuery, {
      skipSort: true,
    });
  }, [results, selectedIndexerFilters, filter, searchQuery]);

  // Single-pass cross-filtered live counts for all facet groups
  const facetCounts = useMemo<FacetMatchCounts>(
    () => computeFacetCounts(baseForFacets, facets, selectedIndexerFilters),
    [baseForFacets, facets, selectedIndexerFilters]
  );

  // Derive filtered results directly from baseForFacets (zero redundant fuzzy search calls)
  const filteredResults = useMemo(() => {
    if (!hasActiveFacetFilters(facets)) {
      return baseForFacets;
    }

    const indexerSet =
      selectedIndexerFilters.length > 0
        ? new Set(selectedIndexerFilters)
        : null;
    const filtered: JackettSearchResult[] = [];

    for (let i = 0; i < baseForFacets.length; i++) {
      const item = baseForFacets[i];
      if (!item) continue;

      let candidate = item;
      if (facets.freeleechOnly) {
        const promoted = promoteMatchingMirror(
          item,
          indexerSet ?? selectedIndexerFilters,
          true
        );
        if (!promoted) continue;
        if (promoted !== item && item.Relevance !== undefined) {
          candidate = registerRelevanceClone(
            {
              ...promoted,
              Relevance: item.Relevance,
            },
            promoted
          );
        } else {
          candidate = promoted;
        }
      }

      if (matchesStructuredFacets(candidate, facets)) {
        filtered.push(candidate);
      }
    }

    return filtered;
  }, [baseForFacets, selectedIndexerFilters, facets]);

  // Decoupled sorting using O(N) quality preset sorting or safe multi-type comparator
  const sortedResults = useMemo(() => {
    if (sortField === "BestMatch") {
      return sortByQualityPreset(filteredResults, qualityPreset, sortDirection);
    }
    return [...filteredResults].sort((a, b) =>
      compareSearchResults(a, b, sortField, sortDirection)
    );
  }, [filteredResults, sortField, sortDirection, qualityPreset]);

  return {
    sortedResults,
    totalResults: sortedResults.length,
    availableYears,
    hasFreeleech,
    hasVideoFacets,
    hasTvResults,
    availableSeasons,
    availableAudio,
    availableReleaseGroups,
    hasTrackerTypes,
    facetCounts,
  };
}
