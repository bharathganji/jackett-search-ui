import { type MutableRefObject, useCallback, useEffect } from "react";

import type { SearchFormHandle } from "@/components/SearchForm";
import { hasActiveStructuredParams } from "@/lib/structuredSearchDisplay";
import {
  DEFAULT_QUALITY_PRESET,
  type JackettSearchResult,
  type QualityPresetId,
  type StructuredFacetFilters,
  type StructuredSearchParams,
  hasStructuredMediaId,
  normalizeStructuredSearchParams,
} from "@/types/search";

import type { IndexerSelectionState } from "../types/indexer";
import type { RecentSearchMeta } from "./useRecentSearches";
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
  qualityPreset: QualityPresetId;
  structuredParams: StructuredSearchParams;
  facetFilters: StructuredFacetFilters;
}

interface UseSearchUrlSyncProps {
  initialUrlState: UrlSearchState;
  stateRef: MutableRefObject<SearchSyncStateSnapshot>;
  initialMountRanRef: MutableRefObject<boolean>;
  searchFormRef: MutableRefObject<SearchFormHandle | null>;
  persistedIndexerSelection: IndexerSelectionState;
  addToRecentSearches: (query: string, meta?: RecentSearchMeta) => void;
  fetchDataJackett: (
    query: string,
    options?: {
      categories?: number[];
      indexerSelectionOverride?: IndexerSelectionState;
      structured?: StructuredSearchParams | undefined;
    }
  ) => void;
  resetSearch: () => void;
  setActiveSearchQuery: (q: string) => void;
  setSelectedCategories: (cats: number[]) => void;
  setSelectedIndexerFilters: (fi: string[]) => void;
  setFilterInputState: (f: string) => void;
  setSortFieldState: (sort: SortField) => void;
  setSortDirectionState: (dir: SortDirection) => void;
  setQualityPresetState: (preset: QualityPresetId) => void;
  setStructuredParamsState: (structured: StructuredSearchParams) => void;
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
  setQualityPresetState,
  setStructuredParamsState,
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
        qualityPreset: overrides?.qualityPreset ?? s.qualityPreset,
        structured: overrides?.structured ?? s.structuredParams,
        facets: overrides?.facets ?? s.facetFilters,
      };
    },
    [stateRef]
  );

  const handlePopState = useCallback(
    (restored: UrlSearchState) => {
      resetSearch();
      const restoredStructured = normalizeStructuredSearchParams(
        restored.structured
      );
      setActiveSearchQuery(restored.q);
      searchFormRef.current?.setQuery(restored.q);
      setSelectedCategories(restored.categories);
      setSelectedIndexerFilters(restored.fi);
      setFilterInputState(restored.f);
      setSortFieldState(restored.sort);
      setSortDirectionState(restored.dir);
      setQualityPresetState(restored.qualityPreset ?? DEFAULT_QUALITY_PRESET);
      setStructuredParamsState(restoredStructured);
      setFacetFiltersState(restored.facets);

      const overrideSel: IndexerSelectionState | null =
        restored.indexers.length > 0
          ? { selectedIndexers: restored.indexers, searchMode: "selected" }
          : null;
      setUrlIndexerOverride(overrideSel);

      if (restored.q.trim() || hasStructuredMediaId(restoredStructured)) {
        setHasSearched(true);
        fetchDataJackett(restored.q, {
          categories: restored.categories,
          structured: restoredStructured,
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
      setQualityPresetState,
      setResults,
      setSelectedCategories,
      setSelectedIndexerFilters,
      setSortDirectionState,
      setSortFieldState,
      setStructuredParamsState,
      setUrlIndexerOverride,
    ]
  );

  const { writeUrlState } = useUrlSearchState({ onPopState: handlePopState });

  // Trigger initial search on mount when URL has a non-empty `q` or structured media ID
  useEffect(() => {
    if (initialMountRanRef.current) return;
    initialMountRanRef.current = true;
    const initialStructured = normalizeStructuredSearchParams(
      initialUrlState.structured
    );
    if (initialUrlState.q.trim() || hasStructuredMediaId(initialStructured)) {
      const targetIndexers =
        initialUrlState.indexers.length > 0
          ? initialUrlState.indexers
          : persistedIndexerSelection.searchMode === "selected"
            ? persistedIndexerSelection.selectedIndexers
            : [];
      addToRecentSearches(initialUrlState.q.trim(), {
        ...(initialUrlState.categories.length > 0
          ? { categories: initialUrlState.categories }
          : {}),
        ...(targetIndexers.length > 0 ? { indexers: targetIndexers } : {}),
        ...(hasActiveStructuredParams(initialStructured)
          ? { structured: initialStructured }
          : {}),
      });
      fetchDataJackett(initialUrlState.q.trim(), {
        categories: initialUrlState.categories,
        structured: initialStructured,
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
    (updater: string | ((prev: string) => string)) => {
      const prev = stateRef.current.filterInput;
      const next = typeof updater === "function" ? updater(prev) : updater;
      stateRef.current.filterInput = next;
      setFilterInputState(next);
      writeUrlState(buildUrlState({ f: next }), "replace", 300);
    },
    [buildUrlState, setFilterInputState, stateRef, writeUrlState]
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

  const handleQualityPresetChange = useCallback(
    (nextPreset: QualityPresetId) => {
      setQualityPresetState(nextPreset);
      writeUrlState(buildUrlState({ qualityPreset: nextPreset }), "replace");
    },
    [buildUrlState, setQualityPresetState, writeUrlState]
  );

  const handleCategoriesChange = useCallback(
    (nextCategories: number[]) => {
      setSelectedCategories(nextCategories);
      if (
        stateRef.current.activeSearchQuery.trim() ||
        hasStructuredMediaId(stateRef.current.structuredParams)
      ) {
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
    handleQualityPresetChange,
    setFacetFilters,
    handleCategoriesChange,
  };
}
