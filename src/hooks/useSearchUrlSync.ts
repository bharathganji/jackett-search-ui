import { type MutableRefObject, useCallback, useEffect } from "react";

import type { SearchFormHandle } from "@/components/SearchForm";
import type {
  JackettSearchResult,
  StructuredFacetFilters,
} from "@/types/search";

import type { IndexerSelectionState } from "../types/indexer";
import {
  type SortDirection,
  type SortField,
  type UrlSearchState,
  useUrlSearchState,
} from "./useUrlSearchState";

export interface SearchSyncStateSnapshot {
  activeSearchQuery: string;
  indexerSelection: IndexerSelectionState;
  selectedCategories: number[];
  selectedIndexerFilters: string[];
  filterInput: string;
  sortField: SortField;
  sortDirection: SortDirection;
  facetFilters: StructuredFacetFilters;
}

interface UseSearchUrlSyncProps {
  initialUrlState: UrlSearchState;
  stateRef: MutableRefObject<SearchSyncStateSnapshot>;
  initialMountRanRef: MutableRefObject<boolean>;
  searchFormRef: MutableRefObject<SearchFormHandle | null>;
  persistedIndexerSelection: IndexerSelectionState;
  addToRecentSearches: (
    query: string,
    meta?: { categories?: number[]; indexers?: string[] }
  ) => void;
  fetchDataJackett: (
    query: string,
    options?: {
      categories?: number[];
      indexerSelectionOverride?: IndexerSelectionState;
    }
  ) => void;
  resetSearch: () => void;
  setActiveSearchQuery: (q: string) => void;
  setSelectedCategories: (cats: number[]) => void;
  setSelectedIndexerFilters: (fi: string[]) => void;
  setFilterInputState: (f: string) => void;
  setSortFieldState: (sort: SortField) => void;
  setSortDirectionState: (dir: SortDirection) => void;
  setFacetFiltersState: (facets: StructuredFacetFilters) => void;
  setUrlIndexerOverride: (sel: IndexerSelectionState | null) => void;
  setHasSearched: (v: boolean) => void;
  setResults: (results: JackettSearchResult[]) => void;
  setError: (error: string | null) => void;
  setInfo: (info: string | null) => void;
}

export function useSearchUrlSync({
  initialUrlState,
  stateRef,
  initialMountRanRef,
  searchFormRef,
  persistedIndexerSelection,
  addToRecentSearches,
  fetchDataJackett,
  resetSearch,
  setActiveSearchQuery,
  setSelectedCategories,
  setSelectedIndexerFilters,
  setFilterInputState,
  setSortFieldState,
  setSortDirectionState,
  setFacetFiltersState,
  setUrlIndexerOverride,
  setHasSearched,
  setResults,
  setError,
  setInfo,
}: UseSearchUrlSyncProps) {
  const buildUrlState = useCallback(
    (overrides?: Partial<UrlSearchState>): UrlSearchState => {
      const s = stateRef.current;
      const targetIndexers =
        s.indexerSelection.searchMode === "selected"
          ? s.indexerSelection.selectedIndexers
          : [];
      return {
        q: overrides?.q ?? s.activeSearchQuery,
        indexers: overrides?.indexers ?? targetIndexers,
        categories: overrides?.categories ?? s.selectedCategories,
        fi: overrides?.fi ?? s.selectedIndexerFilters,
        f: overrides?.f ?? s.filterInput,
        sort: overrides?.sort ?? s.sortField,
        dir: overrides?.dir ?? s.sortDirection,
        facets: overrides?.facets ?? s.facetFilters,
      };
    },
    [stateRef]
  );

  const handlePopState = useCallback(
    (restored: UrlSearchState) => {
      resetSearch();
      setActiveSearchQuery(restored.q);
      searchFormRef.current?.setQuery(restored.q);
      setSelectedCategories(restored.categories);
      setSelectedIndexerFilters(restored.fi);
      setFilterInputState(restored.f);
      setSortFieldState(restored.sort);
      setSortDirectionState(restored.dir);
      setFacetFiltersState(restored.facets);

      const overrideSel: IndexerSelectionState | null =
        restored.indexers.length > 0
          ? { selectedIndexers: restored.indexers, searchMode: "selected" }
          : null;
      setUrlIndexerOverride(overrideSel);

      if (restored.q.trim()) {
        setHasSearched(true);
        fetchDataJackett(restored.q, {
          categories: restored.categories,
          indexerSelectionOverride: overrideSel ?? {
            selectedIndexers: [],
            searchMode: "all",
          },
        });
      } else {
        setHasSearched(false);
        setResults([]);
        setError(null);
        setInfo(null);
      }
    },
    [
      fetchDataJackett,
      resetSearch,
      searchFormRef,
      setActiveSearchQuery,
      setError,
      setFacetFiltersState,
      setFilterInputState,
      setHasSearched,
      setInfo,
      setResults,
      setSelectedCategories,
      setSelectedIndexerFilters,
      setSortDirectionState,
      setSortFieldState,
      setUrlIndexerOverride,
    ]
  );

  const { writeUrlState } = useUrlSearchState({ onPopState: handlePopState });

  // Trigger initial search on mount when URL has a non-empty `q` parameter
  useEffect(() => {
    if (initialMountRanRef.current) return;
    initialMountRanRef.current = true;
    if (initialUrlState.q.trim()) {
      addToRecentSearches(initialUrlState.q.trim());
      fetchDataJackett(initialUrlState.q.trim(), {
        categories: initialUrlState.categories,
        indexerSelectionOverride:
          initialUrlState.indexers.length > 0
            ? {
                selectedIndexers: initialUrlState.indexers,
                searchMode: "selected",
              }
            : persistedIndexerSelection,
      });
    }
  }, [
    addToRecentSearches,
    fetchDataJackett,
    initialMountRanRef,
    initialUrlState,
    persistedIndexerSelection,
  ]);

  const handleIndexerFilterToggle = useCallback(
    (indexerId: string) => {
      const prev = stateRef.current.selectedIndexerFilters;
      const next = prev.includes(indexerId)
        ? prev.filter((id) => id !== indexerId)
        : [...prev, indexerId];
      setSelectedIndexerFilters(next);
      writeUrlState(buildUrlState({ fi: next }), "replace");
    },
    [buildUrlState, setSelectedIndexerFilters, stateRef, writeUrlState]
  );

  const handleClearIndexerFilters = useCallback(() => {
    setSelectedIndexerFilters([]);
    writeUrlState(buildUrlState({ fi: [] }), "replace");
  }, [buildUrlState, setSelectedIndexerFilters, writeUrlState]);

  const setFilterInput = useCallback(
    (next: string) => {
      setFilterInputState(next);
      writeUrlState(buildUrlState({ f: next }), "replace", 300);
    },
    [buildUrlState, setFilterInputState, writeUrlState]
  );

  const handleSortChange = useCallback(
    (field: SortField, direction: SortDirection) => {
      setSortFieldState(field);
      setSortDirectionState(direction);
      writeUrlState(buildUrlState({ sort: field, dir: direction }), "replace");
    },
    [buildUrlState, setSortDirectionState, setSortFieldState, writeUrlState]
  );

  const setFacetFilters = useCallback(
    (
      updater:
        | StructuredFacetFilters
        | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
    ) => {
      const prev = stateRef.current.facetFilters;
      const next = typeof updater === "function" ? updater(prev) : updater;
      setFacetFiltersState(next);
      writeUrlState(buildUrlState({ facets: next }), "replace");
    },
    [buildUrlState, setFacetFiltersState, stateRef, writeUrlState]
  );

  const handleCategoriesChange = useCallback(
    (nextCategories: number[]) => {
      setSelectedCategories(nextCategories);
      if (stateRef.current.activeSearchQuery.trim()) {
        writeUrlState(buildUrlState({ categories: nextCategories }), "replace");
      }
    },
    [buildUrlState, setSelectedCategories, stateRef, writeUrlState]
  );

  return {
    buildUrlState,
    writeUrlState,
    handleIndexerFilterToggle,
    handleClearIndexerFilters,
    setFilterInput,
    handleSortChange,
    setFacetFilters,
    handleCategoriesChange,
  };
}
