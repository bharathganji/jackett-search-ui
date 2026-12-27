import { useCallback, useEffect, useRef } from "react";

import { buildUrlStateFromSnapshot } from "@/lib/searchActionHelpers";
import { hasStructuredMediaId } from "@/lib/structuredSearch";
import type { QualityPresetId, StructuredFacetFilters } from "@/types/search";

import {
  type PendingOptimisticDispatch,
  type SearchSyncStateSnapshot,
  type SearchUrlSyncCallbacks,
  type SearchUrlSyncIndexerContext,
  type SearchUrlSyncRefs,
  type SearchUrlSyncSetters,
  applyPopStateRestoration,
  buildSyncRecentMeta,
  resolveInitialUrlDispatchPlan,
} from "./searchUrlSyncHelpers";
import {
  type SortDirection,
  type SortField,
  type UrlSearchState,
  useUrlSearchState,
} from "./useUrlSearchState";

export type { SearchSyncStateSnapshot };

export interface UseSearchUrlSyncProps {
  initialUrlState: UrlSearchState;
  refs: SearchUrlSyncRefs;
  indexerContext: SearchUrlSyncIndexerContext;
  callbacks: SearchUrlSyncCallbacks;
  setters: SearchUrlSyncSetters;
  suppressUrlWrites?: boolean | undefined;
}

export function useSearchUrlSync({
  initialUrlState,
  refs,
  indexerContext,
  callbacks,
  setters,
  suppressUrlWrites = false,
}: UseSearchUrlSyncProps) {
  const { stateRef, initialMountRanRef, searchFormRef } = refs;
  const {
    indexers = [],
    indexersLoaded = true,
    persistedIndexerSelection,
  } = indexerContext;
  const {
    addToRecentSearches,
    fetchDataJackett,
    getSearchGeneration,
    resetSearch,
  } = callbacks;
  const {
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
  } = setters;

  const pendingOptimisticDispatchRef = useRef<PendingOptimisticDispatch | null>(
    null
  );

  const buildUrlState = useCallback(
    (overrides?: Partial<UrlSearchState>): UrlSearchState =>
      buildUrlStateFromSnapshot(stateRef.current, overrides),
    [stateRef]
  );

  const handlePopState = useCallback(
    (restored: UrlSearchState) => {
      pendingOptimisticDispatchRef.current = null;
      applyPopStateRestoration(
        restored,
        { stateRef, initialMountRanRef, searchFormRef },
        {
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
        },
        { fetchDataJackett, resetSearch }
      );
    },
    [
      fetchDataJackett,
      initialMountRanRef,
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
      setSearchMode,
      setSelectedCategories,
      setSelectedIndexerFilters,
      setSortDirectionState,
      setSortFieldState,
      setStructuredParamsState,
      setUrlIndexerOverride,
      stateRef,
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
    initialMountRanRef.current = true;

    const plan = resolveInitialUrlDispatchPlan(
      initialUrlState,
      persistedIndexerSelection,
      indexers,
      indexersLoaded
    );
    if (!plan) return;

    if (!plan.isOptimisticSelected && plan.shouldRecordRecent) {
      const targetIndexers =
        plan.effectiveSelection.searchMode === "selected"
          ? plan.effectiveSelection.selectedIndexers
          : [];
      addToRecentSearches(
        plan.trimmedQuery,
        buildSyncRecentMeta(
          initialUrlState.categories,
          targetIndexers,
          plan.initialStructured
        )
      );
    }

    fetchDataJackett(plan.trimmedQuery, {
      categories: initialUrlState.categories,
      structured: plan.initialStructured,
      mode: plan.initialMode,
      indexerSelectionOverride: plan.effectiveSelection,
    });

    if (plan.isOptimisticSelected) {
      pendingOptimisticDispatchRef.current = {
        requestedIds: [...plan.effectiveSelection.selectedIndexers],
        query: plan.trimmedQuery,
        categories: initialUrlState.categories,
        structured: plan.initialStructured,
        mode: plan.initialMode,
        shouldRecordRecent: plan.shouldRecordRecent,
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
      addToRecentSearches(
        pending.query,
        buildSyncRecentMeta(
          pending.categories,
          targetIndexers,
          pending.structured
        )
      );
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
