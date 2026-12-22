import { useCallback, useEffect, useLayoutEffect, useMemo } from "react";

import { JackettResultsPanel } from "@/components/JackettResultsPanel";
import { preloadResultsChunks } from "@/components/jackettLazyChunks";
import {
  useDownloadBadges,
  useDownloadClientsState,
  useDownloadQueueState,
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
import type { LiveStatusBadge } from "@/lib/downloadStatus";
import { buildCategoryLabelMap } from "@/lib/indexerApi";
import { summarizeIndexerStatuses } from "@/lib/indexerStatusSummary";
import type { QualityProfile } from "@/lib/qualityProfiles";
import type { ClearSearchOptions } from "@/lib/searchActionHelpers";
import { formatBrowseLabel } from "@/types/search";

import type {
  SearchPipelineControllerProps,
  SearchPipelineHandle,
} from "./types";

export type { SearchPipelineControllerProps, SearchPipelineHandle };

const EMPTY_SET = new Set<string>();
const EMPTY_BADGE_MAP: ReadonlyMap<string, LiveStatusBadge> = new Map();
const EMPTY_QUALITY_PROFILES: QualityProfile[] = [];
const EMPTY_RELEASE_RULES = { blockedGroups: [], blockedKeywords: [] };
const NOOP = () => {};
const NOOP_ZERO = () => 0;

export function SearchPipelineController(props: SearchPipelineControllerProps) {
  const {
    initialUrlState,
    stateRef,
    initialMountRanRef,
    searchFormRef,
    actionsRef,
    onReady,
    onStatusSummaryChange,
    results,
    setResults,
    loading,
    setLoading,
    error,
    setError,
    setInfo,
    hasSearched,
    setHasSearched,
    indexers,
    indexersLoaded,
    indexerSelection,
    persistedIndexerSelection,
    setIndexerSelection,
    setPersistedIndexerSelection,
    setUrlIndexerOverride,
    activeSearchQuery,
    setActiveSearchQuery,
    searchMode,
    setSearchMode,
    selectedCategories,
    setSelectedCategories,
    selectedIndexerFilters,
    setSelectedIndexerFilters,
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
    addToRecentSearches,
    savedSearches,
    saveSearch,
    deleteSavedSearch,
    recordSavedSearchRun,
    onSaveRecentSearch,
    isIncognito = false,
  } = props;

  const clientsSlice = useDownloadClientsState();
  const downloadBadges = useDownloadBadges();
  const downloadQueue = useDownloadQueueState();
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
    stateRef,
    initialMountRanRef,
    searchFormRef,
    indexers,
    indexersLoaded,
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
  const downloadClientsState = clientsSlice?.downloadClientsState;
  const sendSingle = downloadClientsState?.hasRemoteClient
    ? downloadClientsState.sendSingle
    : undefined;
  const sendBatch = downloadClientsState?.hasRemoteClient
    ? downloadClientsState.sendBatch
    : undefined;

  return (
    <JackettResultsPanel
      loading={loading}
      results={results}
      indexers={indexers}
      selectedIndexerFilters={selectedIndexerFilters}
      onToggleIndexerFilter={handleIndexerFilterToggle}
      onClearIndexerFilters={handleClearIndexerFilters}
      indexerStatuses={indexerStatuses}
      onRetryFailedIndexers={handleRetryFailedIndexers}
      activeSearchQuery={activeSearchQuery}
      filterInput={filterInput}
      onFilterInputChange={setFilterInput}
      sortField={sortField}
      sortDirection={sortDirection}
      onSortChange={handleSortChange}
      qualityPreset={qualityPreset}
      onQualityPresetChange={handleQualityPresetChange}
      qualityProfiles={
        studioSnapshot?.studio.qualityProfilesState.allProfiles ??
        EMPTY_QUALITY_PROFILES
      }
      customQualityProfiles={
        studioSnapshot?.studio.qualityProfilesState.customProfiles ??
        EMPTY_QUALITY_PROFILES
      }
      onOpenStudio={
        studioSnapshot?.studio.openStudio ??
        studioActions?.requestOpenStudio ??
        NOOP
      }
      releaseRules={
        studioSnapshot?.studio.releaseRulesState.rules ?? EMPTY_RELEASE_RULES
      }
      bypassReleaseRules={
        studioSnapshot?.studio.releaseRulesState.bypassRules ?? false
      }
      onToggleBypassReleaseRules={
        studioSnapshot?.studio.releaseRulesState.toggleBypassRules ?? NOOP
      }
      onBlockReleaseGroup={
        studioSnapshot?.studio.handleBlockReleaseGroup ?? NOOP
      }
      facetFilters={facetFilters}
      onFacetFiltersChange={setFacetFilters}
      savedKeys={studioSnapshot?.savedTorrentsState.savedKeys ?? EMPTY_SET}
      onToggleSave={studioSnapshot?.savedTorrentsState.toggleSave ?? NOOP}
      onSaveMany={studioSnapshot?.savedTorrentsState.saveMany ?? NOOP_ZERO}
      onCopy={handleCopy}
      onBulkCopyMagnets={handleBulkCopyMagnets}
      onExportMagnetsTxt={handleExportMagnetsTxt}
      onCopySearchLink={handleCopySearchLink}
      onSaveSearch={handleSaveSearch}
      existingSavedCollections={watchlist.existingSavedCollections}
      hasSavedSearchBaseline={watchlist.hasSavedSearchBaseline}
      canMarkSavedSearchSeen={watchlist.canMarkSavedSearchSeen}
      unseenKeys={watchlist.unseenKeys}
      onMarkSavedSearchSeen={watchlist.handleMarkSavedSearchSeen}
      onSendToClient={sendSingle}
      onBulkSendToClient={sendBatch}
      activeClientName={downloadClientsState?.activeClient?.name}
      downloadRouting={clientsSlice?.downloadRouting}
      sendingKeys={downloadClientsState?.sendingKeys ?? EMPTY_SET}
      sentKeys={downloadClientsState?.sentKeys ?? EMPTY_SET}
      liveBadgeByHash={downloadBadges?.liveBadgeByHash ?? EMPTY_BADGE_MAP}
      liveQueueTorrents={downloadQueue?.torrents}
      batchSending={downloadClientsState?.batchSending ?? false}
      onPivotMediaSearch={handlePivotMediaSearch}
      hiddenKeys={studioSnapshot?.hiddenReleasesState.hiddenKeys ?? EMPTY_SET}
      onHideResult={studioSnapshot?.handleHideResult ?? NOOP}
      onHideMany={studioSnapshot?.handleHideMany ?? NOOP}
      showZeroResults={showZeroResults}
      browseLabel={browseLabel}
      indexerSelection={indexerSelection}
      selectedCategories={selectedCategories}
      statusSummary={statusSummary}
      structuredParams={structuredParams}
      onSuggestionClick={suggestionClick}
      onBrowseLatest={browseLatest}
      onSearchAllIndexers={handleSearchAllIndexers}
      onClearSearch={handleClearSearch}
      onClearCategoryAndSearch={handleClearCategoryAndSearch}
      onRelaxStructured={handleRelaxStructured}
      onReplayRecentSearch={replayRecentSearch}
      onSaveRecentSearch={onSaveRecentSearch}
      savedSearches={savedSearches}
      onApplySavedSearch={applySavedSearch}
      onDeleteSavedSearch={deleteSavedSearch}
    />
  );
}
