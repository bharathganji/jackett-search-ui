import { useCallback } from "react";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import {
  type ClearSearchOptions,
  type FetchDataJackettWrapperOptions,
  type UseJackettSearchActionsOptions,
  resolveValidIndexerSelection,
} from "@/lib/searchActionHelpers";
import {
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
  hasStructuredMediaId,
  normalizeStructuredSearchParams,
} from "@/lib/structuredSearch";
import type { IndexerSelectionState } from "@/types/indexer";
import type { StructuredSearchParams } from "@/types/search";

import type { RecentSearchEntry } from "./useRecentSearches";
import {
  DEFAULT_SORT_DIR,
  DEFAULT_SORT_FIELD,
  parseUrlSearchState,
} from "./useUrlSearchState";

export type UseJackettSearchSecondaryActionsOptions = Pick<
  UseJackettSearchActionsOptions,
  | "stateRef"
  | "initialMountRanRef"
  | "searchFormRef"
  | "indexers"
  | "writeUrlState"
  | "retryFailedIndexers"
  | "resetSearch"
  | "announcePolite"
  | "setIndexerSelection"
  | "setPersistedIndexerSelection"
  | "setUrlIndexerOverride"
  | "setActiveSearchQuery"
  | "setSearchMode"
  | "setSelectedCategories"
  | "setSelectedIndexerFilters"
  | "setFilterInputState"
  | "setSortFieldState"
  | "setSortDirectionState"
  | "setQualityPresetState"
  | "setStructuredParamsState"
  | "setFacetFiltersState"
  | "setHasSearched"
  | "setResults"
  | "setError"
  | "setInfo"
> & {
  fetchDataJackettWrapper: (
    queryOverride?: string,
    options?: FetchDataJackettWrapperOptions
  ) => void;
};

export function useJackettSearchSecondaryActions({
  stateRef,
  initialMountRanRef,
  searchFormRef,
  indexers,
  writeUrlState,
  retryFailedIndexers,
  resetSearch,
  announcePolite,
  setIndexerSelection,
  setPersistedIndexerSelection,
  setUrlIndexerOverride,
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
  setHasSearched,
  setResults,
  setError,
  setInfo,
  fetchDataJackettWrapper,
}: UseJackettSearchSecondaryActionsOptions) {
  const notifyInfo = useCallback(
    (message: string) => {
      setInfo(message);
      announcePolite(message);
    },
    [announcePolite, setInfo]
  );

  const handleSearchAllIndexers = useCallback(() => {
    const nextSelection: IndexerSelectionState = {
      ...stateRef.current.indexerSelection,
      searchMode: "all",
    };
    setIndexerSelection(nextSelection);
    if (
      stateRef.current.searchMode === "browse" ||
      stateRef.current.activeSearchQuery.trim() ||
      hasStructuredMediaId(stateRef.current.structuredParams)
    ) {
      fetchDataJackettWrapper(stateRef.current.activeSearchQuery, {
        indexerSelectionOverride: nextSelection,
        modeOverride: stateRef.current.searchMode,
      });
    }
  }, [fetchDataJackettWrapper, setIndexerSelection, stateRef]);

  const handleClearSearch = useCallback(
    (options?: ClearSearchOptions) => {
      initialMountRanRef.current = true;
      resetSearch();
      setActiveSearchQuery("");
      setSearchMode("search");
      searchFormRef.current?.setQuery("");
      setHasSearched(false);
      setResults([]);
      setError(null);
      setInfo(null);
      setUrlIndexerOverride(null);
      setSelectedCategories([]);
      setSelectedIndexerFilters([]);
      setFilterInputState("");
      setSortFieldState(DEFAULT_SORT_FIELD);
      setSortDirectionState(DEFAULT_SORT_DIR);
      setQualityPresetState(DEFAULT_QUALITY_PRESET);
      setStructuredParamsState(DEFAULT_STRUCTURED_SEARCH_PARAMS);
      setFacetFiltersState(DEFAULT_FACET_FILTERS);
      writeUrlState(parseUrlSearchState(""), options?.urlMode ?? "push");
      if (!options?.silent) announcePolite("Returned to homepage");
      if (options?.focusSearch !== false) searchFormRef.current?.focus();
    },
    [
      announcePolite,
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
      writeUrlState,
    ]
  );

  const handleRelaxStructured = useCallback(
    (next: StructuredSearchParams) => {
      const normalized = normalizeStructuredSearchParams(next);
      const q = stateRef.current.activeSearchQuery.trim();
      setStructuredParamsState(normalized);
      if (q || hasStructuredMediaId(normalized)) {
        fetchDataJackettWrapper(q, { structuredOverride: normalized });
      }
    },
    [fetchDataJackettWrapper, setStructuredParamsState, stateRef]
  );

  const handleClearCategoryAndSearch = useCallback(() => {
    setSelectedCategories([]);
    const s = stateRef.current;
    if (
      s.searchMode === "browse" ||
      s.activeSearchQuery.trim() ||
      hasStructuredMediaId(s.structuredParams)
    ) {
      fetchDataJackettWrapper(s.activeSearchQuery, {
        categoriesOverride: [],
        modeOverride: s.searchMode,
      });
    }
  }, [fetchDataJackettWrapper, setSelectedCategories, stateRef]);

  const handleRetryFailedIndexers = useCallback(
    (failedIds: string[]) => {
      const s = stateRef.current;
      const canRetry =
        s.searchMode === "browse" ||
        Boolean(s.activeSearchQuery.trim()) ||
        hasStructuredMediaId(s.structuredParams);
      if (!canRetry || failedIds.length === 0) return;
      retryFailedIndexers(s.activeSearchQuery, failedIds, {
        categories: s.selectedCategories,
        structured: s.structuredParams,
        force: true,
        mode: s.searchMode,
      });
    },
    [retryFailedIndexers, stateRef]
  );

  const handleReplayRecentSearch = useCallback(
    (entry: RecentSearchEntry) => {
      const nextStructured = entry.structured
        ? normalizeStructuredSearchParams(entry.structured)
        : DEFAULT_STRUCTURED_SEARCH_PARAMS;
      const trimmedQ = entry.query.trim();
      if (!trimmedQ && !hasStructuredMediaId(nextStructured)) return;
      const { nextSelection } = resolveValidIndexerSelection(
        indexers,
        entry.indexers ?? [],
        []
      );
      const nextCategories = entry.categories ? [...entry.categories] : [];
      setUrlIndexerOverride(null);
      setPersistedIndexerSelection(nextSelection);
      setSelectedCategories(nextCategories);
      searchFormRef.current?.setQuery(trimmedQ);
      fetchDataJackettWrapper(trimmedQ, {
        categoriesOverride: nextCategories,
        indexerSelectionOverride: nextSelection,
        structuredOverride: nextStructured,
      });
    },
    [
      fetchDataJackettWrapper,
      indexers,
      searchFormRef,
      setPersistedIndexerSelection,
      setSelectedCategories,
      setUrlIndexerOverride,
    ]
  );

  return {
    notifyInfo,
    handleSearchAllIndexers,
    handleClearSearch,
    handleRetryFailedIndexers,
    handleReplayRecentSearch,
    handleRelaxStructured,
    handleClearCategoryAndSearch,
  };
}
