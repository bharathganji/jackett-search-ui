import { memo, useCallback, useEffect, useLayoutEffect, useMemo } from "react";

import { JackettResultsPanel } from "@/components/JackettResultsPanel";
import { preloadResultsChunks } from "@/components/jackettLazyChunks";
import {
  useDownloadClientsState,
  useDownloadQueueMembership,
} from "@/contexts/DownloadsContext";
import { useStudioActions, useStudioSnapshot } from "@/contexts/StudioContext";
import { useAnnouncer } from "@/hooks/useAnnouncer";
import { useClipboardExportActions } from "@/hooks/useClipboardExportActions";
import { useJackettSearchActions } from "@/hooks/useJackettSearchActions";
import type { RecentSearchEntry } from "@/hooks/useRecentSearches";
import { useResultBatching } from "@/hooks/useResultBatching";
import { useSavedSearchWatchlist } from "@/hooks/useSavedSearchWatchlist";
import type {
  SavedSearchMetaInput,
  SavedSearchRecipe,
} from "@/hooks/useSavedSearches";
import { useSearch } from "@/hooks/useSearch";
import { useSearchCache } from "@/hooks/useSearchCache";
import { useSearchUrlSync } from "@/hooks/useSearchUrlSync";
import type { UrlSearchState } from "@/hooks/useUrlSearchState";
import { buildCategoryLabelMap } from "@/lib/indexerApi";
import { summarizeIndexerStatuses } from "@/lib/indexerStatusSummary";
import type { ClearSearchOptions } from "@/lib/searchActionHelpers";
import { formatBrowseLabel } from "@/lib/torznabCategories";

import type {
  SearchPipelineControllerProps,
  SearchPipelineHandle,
} from "./types";
import { useResultsPanelProps } from "./useResultsPanelProps";

export type { SearchPipelineControllerProps, SearchPipelineHandle };

export const SearchPipelineController = memo(function SearchPipelineController({
  lifecycle,
  searchState,
  indexerState,
  filterSortState,
  savedAndRecent,
}: SearchPipelineControllerProps) {
  const {
    initialUrlState,
    stateRef,
    initialMountRanRef,
    searchFormRef,
    actionsRef,
    onReady,
    onStatusSummaryChange,
    isIncognito = false,
  } = lifecycle;
  const {
    results,
    setResults,
    loading,
    setLoading,
    error,
    setError,
    setInfo,
    hasSearched,
    setHasSearched,
    activeSearchQuery,
    setActiveSearchQuery,
    searchMode,
    setSearchMode,
  } = searchState;
  const {
    indexers,
    indexersLoaded,
    indexerSelection,
    persistedIndexerSelection,
    setIndexerSelection,
    setPersistedIndexerSelection,
    setUrlIndexerOverride,
    selectedCategories,
    setSelectedCategories,
    selectedIndexerFilters,
    setSelectedIndexerFilters,
  } = indexerState;
  const {
    filterInput,
    setFilterInputState,
    sortField,
    setSortFieldState,
    sortDirection,
    setSortDirectionState,
    qualityPreset,
    setQualityPresetState,
    structuredParams,
    setStructuredParamsState,
    facetFilters,
    setFacetFiltersState,
  } = filterSortState;
  const {
    addToRecentSearches,
    savedSearches,
    saveSearch,
    deleteSavedSearch,
    recordSavedSearchRun,
    onSaveRecentSearch,
  } = savedAndRecent;

  const clientsSlice = useDownloadClientsState();
  const liveQueueTorrents = useDownloadQueueMembership();
  const studioSnapshot = useStudioSnapshot();
  const studioActions = useStudioActions();

  const { announcePolite } = useAnnouncer();
  const { getCachedResults, setCachedResults, clearCache } = useSearchCache({
    disabled: isIncognito,
  });

  const {
    addResultToBatch,
    processBatch,
    cleanupBatches,
    getGroupedResults,
    seedGroupedResults,
  } = useResultBatching({ setResults });

  const {
    fetchDataJackett,
    retryFailedIndexers,
    cancelSearch,
    resetSearch,
    cleanupSearch,
    indexerStatuses,
    getSearchGeneration,
  } = useSearch({
    indexerSelection,
    indexers,
    setResults,
    setLoading,
    setError,
    setInfo,
    getCachedResults,
    setCachedResults,
    processBatch,
    addResultToBatch,
    cleanupBatches,
    getGroupedResults,
    seedGroupedResults,
  });

  const urlSyncRefs = useMemo(
    () => ({ stateRef, initialMountRanRef, searchFormRef }),
    [initialMountRanRef, searchFormRef, stateRef]
  );

  const urlSyncIndexerContext = useMemo(
    () => ({ indexers, indexersLoaded, persistedIndexerSelection }),
    [indexers, indexersLoaded, persistedIndexerSelection]
  );

  const urlSyncCallbacks = useMemo(
    () => ({
      addToRecentSearches,
      fetchDataJackett,
      getSearchGeneration,
      resetSearch,
    }),
    [addToRecentSearches, fetchDataJackett, getSearchGeneration, resetSearch]
  );

  const urlSyncSetters = useMemo(
    () => ({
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
    }),
    [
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
    ]
  );

  const {
    buildUrlState,
    writeUrlState,
    handleIndexerFilterToggle,
    handleClearIndexerFilters,
    setFilterInput,
    handleSortChange,
    handleQualityPresetChange,
    setFacetFilters,
    handleCategoriesChange,
  } = useSearchUrlSync({
    initialUrlState,
    refs: urlSyncRefs,
    indexerContext: urlSyncIndexerContext,
    callbacks: urlSyncCallbacks,
    setters: urlSyncSetters,
    suppressUrlWrites: isIncognito,
  });

  const {
    handleCopy,
    handleBulkCopyMagnets,
    handleExportMagnetsTxt,
    handleCopySearchLink,
  } = useClipboardExportActions();

  const {
    fetchDataJackettWrapper,
    handleBrowseLatest,
    handlePivotMediaSearch,
    applySearchState,
    notifyInfo,
    handleSearchAllIndexers,
    handleClearSearch,
    handleRetryFailedIndexers,
    handleReplayRecentSearch,
    handleRelaxStructured,
    handleClearCategoryAndSearch,
  } = useJackettSearchActions({
    stateRef,
    initialMountRanRef,
    searchFormRef,
    indexers,
    addToRecentSearches,
    buildUrlState,
    writeUrlState,
    fetchDataJackett,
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
  });

  useEffect(() => {
    return () => {
      initialMountRanRef.current = false;
      cleanupSearch();
    };
  }, [cleanupSearch, initialMountRanRef]);

  const watchlist = useSavedSearchWatchlist({
    savedSearches,
    results,
    loading,
    hasSearched,
    error,
    indexerStatuses,
    recordSavedSearchRun,
    notifyInfo,
  });

  const submitQuery = useCallback(
    (query?: string) => {
      watchlist.clearActiveSavedSearch();
      fetchDataJackettWrapper(query);
    },
    [fetchDataJackettWrapper, watchlist]
  );

  const clearAllSearch = useCallback(
    (options?: ClearSearchOptions) => {
      watchlist.clearActiveSavedSearch();
      handleClearSearch(options);
    },
    [handleClearSearch, watchlist]
  );

  const suggestionClick = useCallback(
    (suggestion: string) => {
      preloadResultsChunks();
      watchlist.clearActiveSavedSearch();
      searchFormRef.current?.setQuery(suggestion);
      fetchDataJackettWrapper(suggestion);
    },
    [fetchDataJackettWrapper, searchFormRef, watchlist]
  );

  const browseLatest = useCallback(
    (categoryId?: number) => {
      preloadResultsChunks();
      watchlist.clearActiveSavedSearch();
      handleBrowseLatest(categoryId);
    },
    [handleBrowseLatest, watchlist]
  );

  const applySavedSearch = useCallback(
    (state: UrlSearchState, recipe?: SavedSearchRecipe) => {
      preloadResultsChunks();
      if (recipe) {
        watchlist.activateSavedSearch(recipe.id);
      } else {
        watchlist.clearActiveSavedSearch();
      }
      applySearchState(state);
    },
    [applySearchState, watchlist]
  );

  const replayRecentSearch = useCallback(
    (entry: RecentSearchEntry) => {
      watchlist.clearActiveSavedSearch();
      handleReplayRecentSearch(entry);
    },
    [handleReplayRecentSearch, watchlist]
  );

  const handleSaveSearch = useCallback(
    (name: string, meta?: SavedSearchMetaInput) => {
      const saved = saveSearch(name, buildUrlState(), meta);
      if (saved) notifyInfo(`Saved search "${saved.name}"`);
    },
    [buildUrlState, notifyInfo, saveSearch]
  );

  actionsRef.current = {
    submitQuery,
    browseLatest,
    clearAllSearch,
    suggestionClick,
    applySavedSearch,
    replayRecentSearch,
    cancelSearch,
    clearCache,
    handleCategoriesChange,
    handleQualityPresetChange,
    buildUrlState,
    handleCopy,
    handleBulkCopyMagnets,
    handleExportMagnetsTxt,
    handleRetryFailedIndexers,
    handleClearSearch,
  };

  useEffect(() => {
    onReady();
  }, [onReady]);

  const statusSummary = useMemo(
    () => summarizeIndexerStatuses(indexerStatuses),
    [indexerStatuses]
  );

  const browseLabel = useMemo(
    () =>
      searchMode === "browse"
        ? formatBrowseLabel(selectedCategories, buildCategoryLabelMap(indexers))
        : undefined,
    [indexers, searchMode, selectedCategories]
  );

  useLayoutEffect(() => {
    onStatusSummaryChange(statusSummary, browseLabel);
  }, [browseLabel, onStatusSummaryChange, statusSummary]);

  const showZeroResults =
    hasSearched && !loading && !error && results.length === 0;

  const panelProps = useResultsPanelProps({
    loading,
    results,
    activeSearchQuery,
    showZeroResults,
    browseLabel,
    indexers,
    indexerStatuses,
    indexerSelection,
    selectedCategories,
    statusSummary,
    structuredParams,
    handleRetryFailedIndexers,
    selectedIndexerFilters,
    handleIndexerFilterToggle,
    handleClearIndexerFilters,
    filterInput,
    setFilterInput,
    sortField,
    sortDirection,
    handleSortChange,
    facetFilters,
    setFacetFilters,
    handlePivotMediaSearch,
    qualityPreset,
    handleQualityPresetChange,
    studioSnapshot,
    studioActions,
    clientsSlice,
    liveQueueTorrents,
    handleCopy,
    handleBulkCopyMagnets,
    handleExportMagnetsTxt,
    handleCopySearchLink,
    handleSaveSearch,
    watchlist,
    suggestionClick,
    browseLatest,
    handleSearchAllIndexers,
    handleClearSearch,
    handleClearCategoryAndSearch,
    handleRelaxStructured,
    replayRecentSearch,
    onSaveRecentSearch,
    savedSearches,
    applySavedSearch,
    deleteSavedSearch,
  });

  return <JackettResultsPanel {...panelProps} />;
});
