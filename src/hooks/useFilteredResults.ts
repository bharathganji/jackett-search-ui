import { useMemo } from "react";

import {
  DEFAULT_FACET_FILTERS,
  type JackettSearchResult,
  type StructuredFacetFilters,
} from "@/types/search";

import {
  advancedFuzzySearch,
  compareSearchResults,
  getEffectiveResultYear,
  hasActiveFacetFilters,
  matchesStructuredFacets,
} from "../lib/searchUtils";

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
  const { availableYears, hasFreeleech } = useMemo(() => {
    const years = new Set<number>();
    let freeleech = false;
    for (const r of results) {
      const y = getEffectiveResultYear(r);
      if (y !== null) years.add(y);
      if (r.DownloadVolumeFactor === 0) freeleech = true;
    }
    return {
      availableYears: Array.from(years).sort((a, b) => b - a),
      hasFreeleech: freeleech,
    };
  }, [results]);

  const filteredResults = useMemo(() => {
    let processed = results;

    // 1. Indexer Filtering (O(1) Set lookup)
    if (selectedIndexerFilters.length > 0) {
      const selectedSet = new Set(selectedIndexerFilters);
      processed = processed.filter((r) => selectedSet.has(r.IndexerId));
    }

    // 2. Structured Facet Filtering (before fuzzy matching & sorting)
    if (hasActiveFacetFilters(facets)) {
      processed = processed.filter((r) => matchesStructuredFacets(r, facets));
    }

    // 3. Fuzzy Filtering & Relevance Scoring (skip redundant pre-sort)
    return advancedFuzzySearch(processed, filter, searchQuery, {
      skipSort: true,
    });
  }, [results, filter, searchQuery, selectedIndexerFilters, facets]);

  // 4. Decoupled Sorting using safe multi-type comparator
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
  };
}
