import { useMemo } from "react";

import {
  DEFAULT_FACET_FILTERS,
  type JackettSearchResult,
  type StructuredFacetFilters,
} from "@/types/search";

import {
  CODEC_FACET_OPTIONS,
  type FacetMatchCounts,
  HDR_FACET_OPTIONS,
  MIN_SEEDER_FACET_OPTIONS,
  QUALITY_FACET_OPTIONS,
  SIZE_FACET_OPTIONS,
  SOURCE_FACET_OPTIONS,
  computeFacetCounts,
} from "../lib/facetCounts";
import {
  advancedFuzzySearch,
  compareSearchResults,
  getEffectiveResultYear,
  getResultMirrors,
  hasActiveFacetFilters,
  isVideoLikeResult,
  matchesStructuredFacets,
  promoteMatchingMirror,
} from "../lib/searchUtils";

export {
  CODEC_FACET_OPTIONS,
  HDR_FACET_OPTIONS,
  MIN_SEEDER_FACET_OPTIONS,
  QUALITY_FACET_OPTIONS,
  SIZE_FACET_OPTIONS,
  SOURCE_FACET_OPTIONS,
  type FacetMatchCounts,
};

interface UseFilteredResultsProps {
  results: JackettSearchResult[];
  filter: string;
  searchQuery: string;
  selectedIndexerFilters: string[];
  sortField: keyof JackettSearchResult;
  sortDirection: "asc" | "desc";
  facets?: StructuredFacetFilters;
}

export function useFilteredResults({
  results,
  filter,
  searchQuery,
  selectedIndexerFilters,
  sortField,
  sortDirection,
  facets = DEFAULT_FACET_FILTERS,
}: UseFilteredResultsProps) {
  const { availableYears, hasFreeleech, hasVideoFacets } = useMemo(() => {
    const years = new Set<number>();
    let freeleech = false;
    let videoLike = false;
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
    }
    return {
      availableYears: Array.from(years).sort((a, b) => b - a),
      hasFreeleech: freeleech,
      hasVideoFacets: videoLike,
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

  // Single-pass cross-filtered live counts for all 8 facet groups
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
          candidate = {
            ...promoted,
            Relevance: item.Relevance,
          };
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

  // Decoupled sorting using safe multi-type comparator
  const sortedResults = useMemo(
    () =>
      [...filteredResults].sort((a, b) =>
        compareSearchResults(a, b, sortField, sortDirection)
      ),
    [filteredResults, sortField, sortDirection]
  );

  return {
    sortedResults,
    totalResults: sortedResults.length,
    availableYears,
    hasFreeleech,
    hasVideoFacets,
    facetCounts,
  };
}
