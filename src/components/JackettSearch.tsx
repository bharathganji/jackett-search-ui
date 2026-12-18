import {
  Suspense,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import type { JackettBackupPayload } from "@/lib/backupUtils";
import { buildCategoryLabelMap } from "@/lib/indexerApi";
import { summarizeIndexerStatuses } from "@/lib/indexerStatusSummary";
import { formatBrowseLabel } from "@/types/search";

import { useJackettSearch } from "../hooks/useJackettSearch";
import { ErrorDisplay } from "./ErrorDisplay";
import { Header } from "./Header";
import { IndexerSelector } from "./IndexerSelector";
import { JackettDrawers } from "./JackettDrawers";
import { SearchForm } from "./SearchForm";
import { SearchSuggestions } from "./SearchSuggestions";
import { SkeletonLoader } from "./SkeletonLoader";
import {
  IndexerChips,
  InfoDisplay,
  ResultsTable,
  ZeroResultsState,
  preloadResultsChunks,
} from "./jackettLazyChunks";
import { SearchStatusBar } from "./search/SearchStatusBar";

// JackettSearch component for searching and displaying results
const JackettSearch = memo(() => {
  const {
    results,
    loading,
    error,
    info,
    hasSearched,
    activeSearchQuery,
    searchMode,
    initialQuery,
    indexerSelection,
    setIndexerSelection,
    selectedCategories,
    setSelectedCategories,
    indexers,
    indexersLoading,
    indexersError,
    refetchIndexers,
    updateIndexerFromTest,
    indexerStatuses,
    selectedIndexerFilters,
    handleIndexerFilterToggle,
    handleClearIndexerFilters,
    filterInput,
    setFilterInput,
    sortField,
    sortDirection,
    handleSortChange,
    qualityPreset,
    handleQualityPresetChange,
    structuredParams,
    setStructuredParams,
    handlePivotMediaSearch,
    facetFilters,
    setFacetFilters,
    fetchDataJackettWrapper,
    handleBrowseLatest,
    handleSearchAllIndexers,
    handleClearSearch,
    handleRetryFailedIndexers,
    handleReplayRecentSearch,
    handleRelaxStructured,
    handleClearCategoryAndSearch,
    handleSaveRecentSearch,
    cancelSearch,
    handleCopy,
    handleBulkCopyMagnets,
    handleExportMagnetsTxt,
    handleCopySearchLink,
    applySearchState,
    buildUrlState,
    notifyInfo,
    savedTorrentsState,
    hiddenReleasesState,
    handleHideResult,
    handleHideMany,
    handleRestoreHidden,
    indexerProfilesState,
    savedSearchesState,
    downloadClientsState,
    downloadQueueState,
    isDownloadsDrawerOpen,
    setIsDownloadsDrawerOpen,
    searchFormRef,
  } = useJackettSearch();

  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const savedButtonRef = useRef<HTMLButtonElement | null>(null);
  const downloadsButtonRef = useRef<HTMLButtonElement | null>(null);
  const backupButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (loading || initialQuery.trim()) {
      preloadResultsChunks();
    }
  }, [initialQuery, loading]);

  const handleSuggestionClick = useCallback(
    (suggestion: string) => {
      preloadResultsChunks();
      searchFormRef.current?.setQuery(suggestion);
      fetchDataJackettWrapper(suggestion);
    },
    [fetchDataJackettWrapper, searchFormRef]
  );

  const handleSaveSearch = useCallback(
    (name: string) => {
      const saved = savedSearchesState.saveSearch(name, buildUrlState());
      if (saved) notifyInfo(`Saved search "${saved.name}"`);
    },
    [buildUrlState, notifyInfo, savedSearchesState]
  );

  const handleBrowseWithPreload = useCallback(
    (categoryId?: number) => {
      preloadResultsChunks();
      handleBrowseLatest(categoryId);
    },
    [handleBrowseLatest]
  );

  const handleApplySavedSearch = useCallback(
    (recipe: SavedSearchRecipe) => {
      preloadResultsChunks();
      applySearchState(recipe.state);
    },
    [applySearchState]
  );

  const handleImportBackup = useCallback(
    (payload: JackettBackupPayload, mode: "merge" | "replace") => {
      const p = indexerProfilesState.importProfiles(
        payload.indexerProfiles,
        mode
      );
      const s = savedSearchesState.importSavedSearches(
        payload.savedSearches,
        mode
      );
      const t = savedTorrentsState.importSavedTorrents(
        payload.savedTorrents,
        mode
      );
      if (payload.hiddenReleases) {
        hiddenReleasesState.importHiddenReleases(payload.hiddenReleases, mode);
      }
      if (payload.qualityPreset)
        handleQualityPresetChange(payload.qualityPreset);
      notifyInfo(
        `Imported ${p} profiles, ${s} saved searches, and ${t} saved torrents`
      );
    },
    [
      handleQualityPresetChange,
      hiddenReleasesState,
      indexerProfilesState,
      notifyInfo,
      savedSearchesState,
      savedTorrentsState,
    ]
  );

  const statusSummary = useMemo(
    () => summarizeIndexerStatuses(indexerStatuses),
    [indexerStatuses]
  );

  const browseLabel = useMemo(() => {
    if (searchMode !== "browse") return undefined;
    return formatBrowseLabel(
      selectedCategories,
      buildCategoryLabelMap(indexers)
    );
  }, [indexers, searchMode, selectedCategories]);

  const showZeroResults =
    hasSearched && !loading && !error && results.length === 0;
  const isSearchActive =
    hasSearched || loading || results.length > 0 || Boolean(error);
  const sendSingle = downloadClientsState.hasRemoteClient
    ? downloadClientsState.sendSingle
    : undefined;
  const sendBatch = downloadClientsState.hasRemoteClient
    ? downloadClientsState.sendBatch
    : undefined;

  return (
    <div className="relative min-h-[100dvh] bg-background selection:bg-primary/20">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:rounded-md focus:bg-primary focus:text-primary-foreground focus:font-semibold focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
      >
        Skip to main content
      </a>
      <div className="flex flex-col w-full max-w-7xl mx-auto gap-5 sm:gap-7 p-3 sm:p-6 animate-fadeIn">
        <div className="w-full max-w-5xl mx-auto">
          <Header
            onResetHome={handleClearSearch}
            showHomeAction={isSearchActive}
            savedCount={savedTorrentsState.savedTorrents.length}
            onOpenSaved={() => setSavedDrawerOpen(true)}
            savedButtonRef={savedButtonRef}
            downloadsButtonRef={downloadsButtonRef}
            backupButtonRef={backupButtonRef}
            savedSearches={savedSearchesState.savedSearches}
            onApplySavedSearch={handleApplySavedSearch}
            onDeleteSavedSearch={savedSearchesState.deleteSavedSearch}
            onOpenDownloadsQueue={
              downloadClientsState.hasRemoteClient
                ? () => setIsDownloadsDrawerOpen(true)
                : undefined
            }
            downloadsActiveCount={downloadQueueState.downloadingCount}
            downloadsTotalCount={downloadQueueState.torrents.length}
            onOpenBackup={() => setBackupModalOpen(true)}
            downloadClients={downloadClientsState.clients}
            activeDownloadClient={downloadClientsState.activeClient}
            selectedDownloadClientId={downloadClientsState.selectedClientId}
            onSelectDownloadClient={downloadClientsState.setSelectedClientId}
            downloadCategory={downloadClientsState.category}
            onDownloadCategoryChange={downloadClientsState.setCategory}
            downloadTags={downloadClientsState.tags}
            onDownloadTagsChange={downloadClientsState.setTags}
            downloadSavePath={downloadClientsState.savePath}
            onDownloadSavePathChange={downloadClientsState.setSavePath}
            downloadPaused={downloadClientsState.paused}
            onDownloadPausedChange={downloadClientsState.setPaused}
            onRefreshDownloadClients={downloadClientsState.refreshClients}
            downloadClientsRefreshing={downloadClientsState.refreshing}
            downloadClientsError={downloadClientsState.error}
          />
        </div>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex flex-col w-full gap-5 sm:gap-7 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
        >
          {/* Unified Search Console */}
          <div className="flex flex-col w-full max-w-4xl mx-auto gap-4 sm:gap-6">
            <SearchForm
              ref={searchFormRef}
              initialValue={initialQuery}
              indexers={indexers}
              onSubmit={fetchDataJackettWrapper}
              onBrowseLatest={() => handleBrowseWithPreload()}
              onCancel={cancelSearch}
              loading={loading}
              selectedCategories={selectedCategories}
              onCategoriesChange={setSelectedCategories}
              structuredParams={structuredParams}
              onStructuredParamsChange={setStructuredParams}
              savedSearches={savedSearchesState.savedSearches}
              onApplySavedSearch={handleApplySavedSearch}
              onDeleteSavedSearch={savedSearchesState.deleteSavedSearch}
              onReplayRecentSearch={handleReplayRecentSearch}
              onSaveRecentSearch={handleSaveRecentSearch}
            />

            {error && (
              <div className="w-full">
                <ErrorDisplay error={error} onRetry={fetchDataJackettWrapper} />
              </div>
            )}
            {info && (
              <Suspense fallback={null}>
                <div className="w-full">
                  <InfoDisplay message={info} variant="info" />
                </div>
              </Suspense>
            )}

            {statusSummary && (loading || hasSearched) && (
              <SearchStatusBar
                statusSummary={statusSummary}
                loading={loading}
                browseLabel={browseLabel}
                onRetryFailed={handleRetryFailedIndexers}
                onClearSearch={handleClearSearch}
              />
            )}

            <div className="mb-2 sm:mb-0">
              <IndexerSelector
                indexers={indexers}
                loading={indexersLoading}
                error={indexersError}
                selectionState={indexerSelection}
                onSelectionChange={setIndexerSelection}
                onRefetch={refetchIndexers}
                onIndexerTested={updateIndexerFromTest}
                profiles={indexerProfilesState.profiles}
                onCreateProfile={indexerProfilesState.createProfile}
                onRenameProfile={indexerProfilesState.renameProfile}
                onDeleteProfile={indexerProfilesState.deleteProfile}
                onProfileNotice={notifyInfo}
              />
            </div>
          </div>

          {loading && results.length === 0 && (
            <div className="p-2 sm:p-4 animate-fadeIn">
              <SkeletonLoader rows={10} />
            </div>
          )}

          {results.length > 0 ? (
            <Suspense
              fallback={
                <div className="p-2 sm:p-4 animate-fadeIn">
                  <SkeletonLoader rows={10} />
                </div>
              }
            >
              <div className="space-y-4 sm:space-y-5">
                <div className="w-full">
                  <IndexerChips
                    results={results}
                    indexers={indexers}
                    selectedIndexerFilters={selectedIndexerFilters}
                    onToggleFilter={handleIndexerFilterToggle}
                    onClearFilters={handleClearIndexerFilters}
                    indexerStatuses={indexerStatuses}
                    onRetryFailed={handleRetryFailedIndexers}
                    loading={loading}
                  />
                </div>

                <ResultsTable
                  results={results}
                  onCopy={handleCopy}
                  selectedIndexerFilters={selectedIndexerFilters}
                  onToggleIndexerFilter={handleIndexerFilterToggle}
                  searchQuery={activeSearchQuery}
                  onClearIndexerFilters={handleClearIndexerFilters}
                  isStreaming={loading}
                  filterInput={filterInput}
                  onFilterInputChange={setFilterInput}
                  sortField={sortField}
                  sortDirection={sortDirection}
                  onSortChange={handleSortChange}
                  qualityPreset={qualityPreset}
                  onQualityPresetChange={handleQualityPresetChange}
                  facetFilters={facetFilters}
                  onFacetFiltersChange={setFacetFilters}
                  savedKeys={savedTorrentsState.savedKeys}
                  onToggleSave={savedTorrentsState.toggleSave}
                  onSaveMany={savedTorrentsState.saveMany}
                  onBulkCopyMagnets={handleBulkCopyMagnets}
                  onExportMagnetsTxt={handleExportMagnetsTxt}
                  onCopySearchLink={handleCopySearchLink}
                  onSaveSearch={handleSaveSearch}
                  onSendToClient={sendSingle}
                  onBulkSendToClient={sendBatch}
                  activeClientName={downloadClientsState.activeClient?.name}
                  sendingKeys={downloadClientsState.sendingKeys}
                  sentKeys={downloadClientsState.sentKeys}
                  liveStatusByHash={downloadQueueState.liveStatusByHash}
                  liveBadgeByHash={downloadQueueState.liveBadgeByHash}
                  batchSending={downloadClientsState.batchSending}
                  onPivotMediaSearch={handlePivotMediaSearch}
                  hiddenKeys={hiddenReleasesState.hiddenKeys}
                  onHideResult={handleHideResult}
                  onHideMany={handleHideMany}
                  onRestoreHidden={handleRestoreHidden}
                />
              </div>
            </Suspense>
          ) : showZeroResults ? (
            <Suspense fallback={null}>
              <div className="max-w-4xl mx-auto w-full animate-fadeIn">
                <ZeroResultsState
                  query={activeSearchQuery}
                  browseLabel={browseLabel}
                  searchMode={indexerSelection.searchMode}
                  selectedIndexerCount={
                    indexerSelection.selectedIndexers.length
                  }
                  selectedCategories={selectedCategories}
                  failedIndexers={statusSummary?.failed ?? []}
                  structuredParams={structuredParams}
                  onBroadenQuery={handleSuggestionClick}
                  onSearchAllIndexers={handleSearchAllIndexers}
                  onRetryFailed={handleRetryFailedIndexers}
                  onClearSearch={handleClearSearch}
                  onClearCategory={handleClearCategoryAndSearch}
                  onRelaxStructured={handleRelaxStructured}
                />
              </div>
            </Suspense>
          ) : (
            !loading && (
              <div className="max-w-4xl mx-auto w-full animate-fadeIn">
                <SearchSuggestions
                  onSuggestionClick={handleSuggestionClick}
                  onBrowseLatest={handleBrowseWithPreload}
                  onReplayRecentSearch={handleReplayRecentSearch}
                  onSaveRecentSearch={handleSaveRecentSearch}
                  savedSearches={savedSearchesState.savedSearches}
                  onApplySavedSearch={(state) => {
                    preloadResultsChunks();
                    applySearchState(state);
                  }}
                  onDeleteSavedSearch={savedSearchesState.deleteSavedSearch}
                />
              </div>
            )
          )}
        </main>
      </div>

      <JackettDrawers
        savedDrawerOpen={savedDrawerOpen}
        onCloseSavedDrawer={() => setSavedDrawerOpen(false)}
        savedTorrents={savedTorrentsState.savedTorrents}
        onRemoveSaved={savedTorrentsState.removeSaved}
        onClearSaved={savedTorrentsState.clearSaved}
        onUpdateSavedMeta={savedTorrentsState.updateSavedMeta}
        onCopy={handleCopy}
        onBulkCopyMagnets={handleBulkCopyMagnets}
        onExportMagnetsTxt={handleExportMagnetsTxt}
        onSendToClient={sendSingle}
        onBulkSendToClient={sendBatch}
        activeClientName={downloadClientsState.activeClient?.name}
        sendingKeys={downloadClientsState.sendingKeys}
        sentKeys={downloadClientsState.sentKeys}
        liveStatusByHash={downloadQueueState.liveStatusByHash}
        batchSending={downloadClientsState.batchSending}
        savedRestoreEl={savedButtonRef}
        downloadsDrawerOpen={isDownloadsDrawerOpen}
        onCloseDownloadsDrawer={() => setIsDownloadsDrawerOpen(false)}
        queueTorrents={downloadQueueState.torrents}
        queueTelemetry={downloadQueueState.telemetry}
        queueAltSpeedPending={downloadQueueState.altSpeedPending}
        queueLoading={downloadQueueState.loading}
        queueError={downloadQueueState.error}
        queueActionPendingHashes={downloadQueueState.actionPendingHashes}
        onRefreshQueue={downloadQueueState.refresh}
        onQueueAction={downloadQueueState.performAction}
        onQueueBulkAction={downloadQueueState.performBulkAction}
        onToggleAltSpeed={downloadQueueState.toggleAltSpeed}
        downloadsRestoreEl={downloadsButtonRef}
        backupModalOpen={backupModalOpen}
        onCloseBackupModal={() => setBackupModalOpen(false)}
        indexerProfiles={indexerProfilesState.profiles}
        savedSearches={savedSearchesState.savedSearches}
        hiddenReleases={hiddenReleasesState.hiddenReleases}
        qualityPreset={qualityPreset}
        onImportBackup={handleImportBackup}
        backupRestoreEl={backupButtonRef}
      />
    </div>
  );
});

export default JackettSearch;
