import { type MutableRefObject, useCallback, useEffect, useRef } from "react";

import type { SearchFormHandle } from "@/components/SearchForm";
import { hasActiveStructuredParams } from "@/lib/structuredSearchDisplay";
import {
  DEFAULT_QUALITY_PRESET,
  type JackettSearchResult,
  type QualityPresetId,
  type SearchMode,
  type StructuredFacetFilters,
  type StructuredSearchParams,
  hasStructuredMediaId,
  normalizeStructuredSearchParams,
} from "@/types/search";

import type { Indexer, IndexerSelectionState } from "../types/indexer";
import type { RecentSearchMeta } from "./useRecentSearches";
import {
  type SortDirection,
  type SortField,
  type UrlSearchState,
  useUrlSearchState,
} from "./useUrlSearchState";

export interface SearchSyncStateSnapshot {
  activeSearchQuery: string;
  searchMode: SearchMode;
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
  indexers?: Indexer[];
  indexersLoaded?: boolean;
  persistedIndexerSelection: IndexerSelectionState;
  addToRecentSearches: (query: string, meta?: RecentSearchMeta) => void;
  fetchDataJackett: (
    query: string,
    options?: {
      categories?: number[];
      indexerSelectionOverride?: IndexerSelectionState;
      structured?: StructuredSearchParams | undefined;
      mode?: SearchMode | undefined;
    }
  ) => void;
  getSearchGeneration?: (() => number) | undefined;
  resetSearch: () => void;
  setActiveSearchQuery: (q: string) => void;
  setSearchMode: (mode: SearchMode) => void;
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
  suppressUrlWrites?: boolean | undefined;
}

export function useSearchUrlSync({
  initialUrlState,
  stateRef,
  initialMountRanRef,
  searchFormRef,
  indexers = [],
  indexersLoaded = true,
  persistedIndexerSelection,
  addToRecentSearches,
  fetchDataJackett,
  getSearchGeneration,
  resetSearch,
  setActiveSearchQuery,
  setSearchMode,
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
  suppressUrlWrites = false,
}: UseSearchUrlSyncProps) {
  const pendingOptimisticDispatchRef = useRef<{
    requestedIds: string[];
    query: string;
    categories: number[];
    structured: StructuredSearchParams;
    mode: SearchMode;
    shouldRecordRecent: boolean;
    generation: number | undefined;
  } | null>(null);

  const buildUrlState = useCallback(
    (overrides?: Partial<UrlSearchState>): UrlSearchState => {
      const s = stateRef.current;
      const targetIndexers =
        s.indexerSelection.searchMode === "selected"
          ? s.indexerSelection.selectedIndexers
          : [];
      return {
        q: overrides?.q ?? s.activeSearchQuery,
        mode:
          overrides && "mode" in overrides
            ? overrides.mode
            : s.searchMode === "browse"
              ? "browse"
              : undefined,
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
      initialMountRanRef.current = true;
      pendingOptimisticDispatchRef.current = null;
      resetSearch();
      const restoredStructured = normalizeStructuredSearchParams(
        restored.structured
      );
      setActiveSearchQuery(restored.q);
      setSearchMode(restored.mode === "browse" ? "browse" : "search");
      searchFormRef.current?.setQuery(restored.q);
      setSelectedCategories(restored.categories);
      setSelectedIndexerFilters(restored.fi);
      setFilterInputState(restored.f);
      setSortFieldState(restored.sort);
      setSortDirectionState(restored.dir);
      setQualityPresetState(restored.qualityPreset ?? DEFAULT_QUALITY_PRESET);
      setStructuredParamsState(restoredStructured);
      setFacetFiltersState(restored.facets);

      const hasRestoredSearch = Boolean(
        restored.q.trim() ||
        hasStructuredMediaId(restoredStructured) ||
        restored.mode === "browse"
      );
      const overrideSel: IndexerSelectionState | null =
        restored.indexers.length > 0
          ? { selectedIndexers: restored.indexers, searchMode: "selected" }
          : hasRestoredSearch
            ? { selectedIndexers: [], searchMode: "all" }
            : null;
      setUrlIndexerOverride(overrideSel);

      if (hasRestoredSearch) {
        setHasSearched(true);
        fetchDataJackett(restored.q, {
          categories: restored.categories,
          structured: restoredStructured,
          mode: restored.mode === "browse" ? "browse" : "search",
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
      initialMountRanRef,
      resetSearch,
      searchFormRef,
      setActiveSearchQuery,
      setSearchMode,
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

  const { writeUrlState } = useUrlSearchState({
    onPopState: handlePopState,
    suppressWrites: suppressUrlWrites,
  });

  // Trigger initial search on mount when URL has a non-empty `q`, structured media ID, or browse mode.
  // Dispatches optimistically in parallel with GET /api/indexers and reconciles after load.
  useEffect(() => {
    if (initialMountRanRef.current) return;
    const initialStructured = normalizeStructuredSearchParams(
      initialUrlState.structured
    );
    const isInitialBrowse = initialUrlState.mode === "browse";
    const hasInitialSearch = Boolean(
      initialUrlState.q.trim() ||
      hasStructuredMediaId(initialStructured) ||
      isInitialBrowse
    );

    if (!hasInitialSearch) {
      initialMountRanRef.current = true;
      return;
    }

    initialMountRanRef.current = true;

    const liveIds =
      indexersLoaded && indexers.length > 0
        ? new Set(indexers.map((idx) => idx.id))
        : null;

    let effectiveSelection: IndexerSelectionState;
    if (initialUrlState.indexers.length > 0) {
      const validUrlIds = liveIds
        ? initialUrlState.indexers.filter((id) => liveIds.has(id))
        : initialUrlState.indexers;
      effectiveSelection =
        validUrlIds.length > 0
          ? { selectedIndexers: validUrlIds, searchMode: "selected" }
          : { selectedIndexers: [], searchMode: "all" };
    } else if (
      persistedIndexerSelection.searchMode === "selected" &&
      persistedIndexerSelection.selectedIndexers.length > 0
    ) {
      const validPersistedIds = liveIds
        ? persistedIndexerSelection.selectedIndexers.filter((id) =>
            liveIds.has(id)
          )
        : persistedIndexerSelection.selectedIndexers;
      effectiveSelection =
        validPersistedIds.length > 0
          ? { selectedIndexers: validPersistedIds, searchMode: "selected" }
          : { selectedIndexers: [], searchMode: "all" };
    } else {
      effectiveSelection = { selectedIndexers: [], searchMode: "all" };
    }

    const trimmedQuery = initialUrlState.q.trim();
    const initialMode: SearchMode = isInitialBrowse ? "browse" : "search";
    const shouldRecordRecent = Boolean(
      trimmedQuery || hasStructuredMediaId(initialStructured)
    );
    const isOptimisticSelected =
      !indexersLoaded &&
      effectiveSelection.searchMode === "selected" &&
      effectiveSelection.selectedIndexers.length > 0;

    if (!isOptimisticSelected && shouldRecordRecent) {
      const targetIndexers =
        effectiveSelection.searchMode === "selected"
          ? effectiveSelection.selectedIndexers
          : [];
      addToRecentSearches(trimmedQuery, {
        ...(initialUrlState.categories.length > 0
          ? { categories: initialUrlState.categories }
          : {}),
        ...(targetIndexers.length > 0 ? { indexers: targetIndexers } : {}),
        ...(hasActiveStructuredParams(initialStructured)
          ? { structured: initialStructured }
          : {}),
      });
    }

    fetchDataJackett(trimmedQuery, {
      categories: initialUrlState.categories,
      structured: initialStructured,
      mode: initialMode,
      indexerSelectionOverride: effectiveSelection,
    });

    if (isOptimisticSelected) {
      pendingOptimisticDispatchRef.current = {
        requestedIds: [...effectiveSelection.selectedIndexers],
        query: trimmedQuery,
        categories: initialUrlState.categories,
        structured: initialStructured,
        mode: initialMode,
        shouldRecordRecent,
        generation: getSearchGeneration?.(),
      };
    }
  }, [
    addToRecentSearches,
    fetchDataJackett,
    getSearchGeneration,
    indexers,
    indexersLoaded,
    initialMountRanRef,
    initialUrlState,
    persistedIndexerSelection,
  ]);

  // Post-load reconciliation for optimistic selected-indexer dispatches
  useEffect(() => {
    if (!indexersLoaded) return;
    const pending = pendingOptimisticDispatchRef.current;
    if (!pending) return;
    pendingOptimisticDispatchRef.current = null;

    if (
      getSearchGeneration &&
      pending.generation !== undefined &&
      getSearchGeneration() !== pending.generation
    ) {
      return;
    }

    if (
      stateRef.current.activeSearchQuery.trim() !== pending.query ||
      stateRef.current.searchMode !== pending.mode
    ) {
      return;
    }

    const recordRecent = (targetIndexers: string[]) => {
      if (!pending.shouldRecordRecent) return;
      addToRecentSearches(pending.query, {
        ...(pending.categories.length > 0
          ? { categories: pending.categories }
          : {}),
        ...(targetIndexers.length > 0 ? { indexers: targetIndexers } : {}),
        ...(hasActiveStructuredParams(pending.structured)
          ? { structured: pending.structured }
          : {}),
      });
    };

    if (indexers.length === 0) {
      recordRecent(pending.requestedIds);
      return;
    }

    const liveIds = new Set(indexers.map((idx) => idx.id));
    const validIds = pending.requestedIds.filter((id) => liveIds.has(id));
    if (validIds.length > 0) {
      recordRecent(validIds);
      return;
    }

    resetSearch();
    setError(null);
    setInfo(null);
    recordRecent([]);
    fetchDataJackett(pending.query, {
      categories: pending.categories,
      structured: pending.structured,
      mode: pending.mode,
      indexerSelectionOverride: {
        selectedIndexers: [],
        searchMode: "all",
      },
    });
  }, [
    addToRecentSearches,
    fetchDataJackett,
    getSearchGeneration,
    indexers,
    indexersLoaded,
    resetSearch,
    setError,
    setInfo,
    stateRef,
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
        hasStructuredMediaId(stateRef.current.structuredParams) ||
        stateRef.current.searchMode === "browse"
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
