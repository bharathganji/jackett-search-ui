import {
  Suspense,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useSavedSearchWatchlist } from "@/hooks/useSavedSearchWatchlist";
import type {
  SavedSearchMetaInput,
  SavedSearchRecipe,
} from "@/hooks/useSavedSearches";
import { useStudioState } from "@/hooks/useStudioState";
import type { JackettBackupPayload } from "@/lib/backupUtils";
import { buildCategoryLabelMap } from "@/lib/indexerApi";
import { summarizeIndexerStatuses } from "@/lib/indexerStatusSummary";
import { formatBrowseLabel } from "@/types/search";

import { useJackettSearch } from "../hooks/useJackettSearch";
import { ErrorDisplay } from "./ErrorDisplay";
import { Header } from "./Header";
import { IndexerSelector } from "./IndexerSelector";
import { JackettDrawers } from "./JackettDrawers";
import { JackettResultsPanel } from "./JackettResultsPanel";
import { SearchForm } from "./SearchForm";
import { InfoDisplay, preloadResultsChunks } from "./jackettLazyChunks";
import { SearchStatusBar } from "./search/SearchStatusBar";

// JackettSearch component for searching and displaying results
const JackettSearch = memo(() => {
  const s = useJackettSearch();
  const {
    results,
    loading,
    error,
    info,
    hasSearched,
    indexers,
    selectedCategories,
    indexerStatuses,
    qualityPreset,
    handleQualityPresetChange,
    fetchDataJackettWrapper,
    handleBrowseLatest,
    handleClearSearch,
    applySearchState,
    buildUrlState,
    notifyInfo,
    savedTorrentsState,
    hiddenReleasesState,
    indexerProfilesState,
    savedSearchesState,
    downloadClientsState,
    downloadQueueState,
    searchFormRef,
  } = s;

  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const savedButtonRef = useRef<HTMLButtonElement | null>(null);
  const downloadsButtonRef = useRef<HTMLButtonElement | null>(null);
  const backupButtonRef = useRef<HTMLButtonElement | null>(null);

  const studio = useStudioState();
  const watchlist = useSavedSearchWatchlist({
    savedSearches: savedSearchesState.savedSearches,
    results,
    loading,
    hasSearched,
    recordSavedSearchRun: savedSearchesState.recordSavedSearchRun,
    notifyInfo,
  });

  useEffect(() => {
    if (loading || s.initialQuery.trim()) {
      preloadResultsChunks();
    }
  }, [s.initialQuery, loading]);

  const handleSubmitQuery = useCallback(
    (query?: string) => {
      watchlist.clearActiveSavedSearch();
      fetchDataJackettWrapper(query);
    },
    [fetchDataJackettWrapper, watchlist]
  );

  const handleClearAllSearch = useCallback(() => {
    watchlist.clearActiveSavedSearch();
    handleClearSearch();
  }, [handleClearSearch, watchlist]);

  const handleSuggestionClick = useCallback(
    (suggestion: string) => {
      preloadResultsChunks();
      watchlist.clearActiveSavedSearch();
      searchFormRef.current?.setQuery(suggestion);
      fetchDataJackettWrapper(suggestion);
    },
    [fetchDataJackettWrapper, searchFormRef, watchlist]
  );

  const handleSaveSearch = useCallback(
    (name: string, meta?: SavedSearchMetaInput) => {
      const saved = savedSearchesState.saveSearch(name, buildUrlState(), meta);
      if (saved) notifyInfo(`Saved search "${saved.name}"`);
    },
    [buildUrlState, notifyInfo, savedSearchesState]
  );

  const handleBrowseWithPreload = useCallback(
    (categoryId?: number) => {
      preloadResultsChunks();
      watchlist.clearActiveSavedSearch();
      handleBrowseLatest(categoryId);
    },
    [handleBrowseLatest, watchlist]
  );

  const handleApplySavedSearch = useCallback(
    (recipe: SavedSearchRecipe) => {
      preloadResultsChunks();
      watchlist.activateSavedSearch(recipe.id);
      applySearchState(recipe.state);
    },
    [applySearchState, watchlist]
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
      if (payload.customQualityProfiles) {
        studio.qualityProfilesState.importCustomProfiles(
          payload.customQualityProfiles,
          mode
        );
      }
      if (payload.releaseRules) {
        studio.releaseRulesState.importReleaseRules(payload.releaseRules, mode);
      }
      if (payload.qualityPreset) {
        handleQualityPresetChange(payload.qualityPreset);
      }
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
      studio.qualityProfilesState,
      studio.releaseRulesState,
    ]
  );

  const statusSummary = useMemo(
    () => summarizeIndexerStatuses(indexerStatuses),
    [indexerStatuses]
  );

  const browseLabel = useMemo(() => {
    if (s.searchMode !== "browse") return undefined;
    return formatBrowseLabel(
      selectedCategories,
      buildCategoryLabelMap(indexers)
    );
  }, [indexers, s.searchMode, selectedCategories]);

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
            onResetHome={handleClearAllSearch}
            showHomeAction={isSearchActive}
            savedCount={savedTorrentsState.savedTorrents.length}
            onOpenSaved={() => setSavedDrawerOpen(true)}
            savedButtonRef={savedButtonRef}
            downloadsButtonRef={downloadsButtonRef}
            backupButtonRef={backupButtonRef}
            savedSearches={savedSearchesState.savedSearches}
            onApplySavedSearch={handleApplySavedSearch}
            onUpdateSavedSearch={savedSearchesState.updateSavedSearch}
            onDeleteSavedSearch={savedSearchesState.deleteSavedSearch}
            canUpdateCurrentFilters={isSearchActive}
            onGetCurrentSearchState={buildUrlState}
            onOpenDownloadsQueue={
              downloadClientsState.hasRemoteClient
                ? () => s.setIsDownloadsDrawerOpen(true)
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
              initialValue={s.initialQuery}
              indexers={indexers}
              onSubmit={handleSubmitQuery}
              onBrowseLatest={() => handleBrowseWithPreload()}
              onCancel={s.cancelSearch}
              loading={loading}
              selectedCategories={selectedCategories}
              onCategoriesChange={s.setSelectedCategories}
              structuredParams={s.structuredParams}
              onStructuredParamsChange={s.setStructuredParams}
              savedSearches={savedSearchesState.savedSearches}
              onApplySavedSearch={handleApplySavedSearch}
              onDeleteSavedSearch={savedSearchesState.deleteSavedSearch}
              onReplayRecentSearch={(entry) => {
                watchlist.clearActiveSavedSearch();
                s.handleReplayRecentSearch(entry);
              }}
              onSaveRecentSearch={s.handleSaveRecentSearch}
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
                onRetryFailed={s.handleRetryFailedIndexers}
                onClearSearch={handleClearSearch}
              />
            )}

            <div className="mb-2 sm:mb-0">
              <IndexerSelector
                indexers={indexers}
                healthOverrides={s.indexerHealthOverrides}
                loading={s.indexersLoading}
                error={s.indexersError}
                selectionState={s.indexerSelection}
                onSelectionChange={s.setIndexerSelection}
                onRefetch={s.refetchIndexers}
                onIndexerTested={s.updateIndexerFromTest}
                profiles={indexerProfilesState.profiles}
                onCreateProfile={indexerProfilesState.createProfile}
                onRenameProfile={indexerProfilesState.renameProfile}
                onDeleteProfile={indexerProfilesState.deleteProfile}
                onProfileNotice={notifyInfo}
              />
            </div>
          </div>

          <JackettResultsPanel
            loading={loading}
            results={results}
            indexers={indexers}
            selectedIndexerFilters={s.selectedIndexerFilters}
            onToggleIndexerFilter={s.handleIndexerFilterToggle}
            onClearIndexerFilters={s.handleClearIndexerFilters}
            indexerStatuses={indexerStatuses}
            onRetryFailedIndexers={s.handleRetryFailedIndexers}
            activeSearchQuery={s.activeSearchQuery}
            filterInput={s.filterInput}
            onFilterInputChange={s.setFilterInput}
            sortField={s.sortField}
            sortDirection={s.sortDirection}
            onSortChange={s.handleSortChange}
            qualityPreset={qualityPreset}
            onQualityPresetChange={handleQualityPresetChange}
            qualityProfiles={studio.qualityProfilesState.allProfiles}
            customQualityProfiles={studio.qualityProfilesState.customProfiles}
            onOpenStudio={studio.openStudio}
            releaseRules={studio.releaseRulesState.rules}
            bypassReleaseRules={studio.releaseRulesState.bypassRules}
            onToggleBypassReleaseRules={
              studio.releaseRulesState.toggleBypassRules
            }
            onBlockReleaseGroup={studio.handleBlockReleaseGroup}
            facetFilters={s.facetFilters}
            onFacetFiltersChange={s.setFacetFilters}
            savedKeys={savedTorrentsState.savedKeys}
            onToggleSave={savedTorrentsState.toggleSave}
            onSaveMany={savedTorrentsState.saveMany}
            onCopy={s.handleCopy}
            onBulkCopyMagnets={s.handleBulkCopyMagnets}
            onExportMagnetsTxt={s.handleExportMagnetsTxt}
            onCopySearchLink={s.handleCopySearchLink}
            onSaveSearch={handleSaveSearch}
            existingSavedCollections={watchlist.existingSavedCollections}
            hasSavedSearchBaseline={watchlist.hasSavedSearchBaseline}
            unseenKeys={watchlist.unseenKeys}
            onMarkSavedSearchSeen={watchlist.handleMarkSavedSearchSeen}
            onSendToClient={sendSingle}
            onBulkSendToClient={sendBatch}
            activeClientName={downloadClientsState.activeClient?.name}
            sendingKeys={downloadClientsState.sendingKeys}
            sentKeys={downloadClientsState.sentKeys}
            liveStatusByHash={downloadQueueState.liveStatusByHash}
            liveBadgeByHash={downloadQueueState.liveBadgeByHash}
            batchSending={downloadClientsState.batchSending}
            onPivotMediaSearch={s.handlePivotMediaSearch}
            hiddenKeys={hiddenReleasesState.hiddenKeys}
            onHideResult={s.handleHideResult}
            onHideMany={s.handleHideMany}
            showZeroResults={showZeroResults}
            browseLabel={browseLabel}
            indexerSelection={s.indexerSelection}
            selectedCategories={selectedCategories}
            statusSummary={statusSummary}
            structuredParams={s.structuredParams}
            onSuggestionClick={handleSuggestionClick}
            onBrowseLatest={handleBrowseWithPreload}
            onSearchAllIndexers={s.handleSearchAllIndexers}
            onClearSearch={handleClearSearch}
            onClearCategoryAndSearch={s.handleClearCategoryAndSearch}
            onRelaxStructured={s.handleRelaxStructured}
            onReplayRecentSearch={(entry) => {
              watchlist.clearActiveSavedSearch();
              s.handleReplayRecentSearch(entry);
            }}
            onSaveRecentSearch={s.handleSaveRecentSearch}
            savedSearches={savedSearchesState.savedSearches}
            onApplySavedSearch={(state, recipe) => {
              preloadResultsChunks();
              if (recipe) {
                watchlist.activateSavedSearch(recipe.id);
              } else {
                watchlist.clearActiveSavedSearch();
              }
              applySearchState(state);
            }}
            onDeleteSavedSearch={savedSearchesState.deleteSavedSearch}
          />
        </main>
      </div>

      <JackettDrawers
        savedDrawerOpen={savedDrawerOpen}
        onCloseSavedDrawer={() => setSavedDrawerOpen(false)}
        savedTorrents={savedTorrentsState.savedTorrents}
        onRemoveSaved={savedTorrentsState.removeSaved}
        onClearSaved={savedTorrentsState.clearSaved}
        onUpdateSavedMeta={savedTorrentsState.updateSavedMeta}
        onCopy={s.handleCopy}
        onBulkCopyMagnets={s.handleBulkCopyMagnets}
        onExportMagnetsTxt={s.handleExportMagnetsTxt}
        onSendToClient={sendSingle}
        onBulkSendToClient={sendBatch}
        activeClientName={downloadClientsState.activeClient?.name}
        sendingKeys={downloadClientsState.sendingKeys}
        sentKeys={downloadClientsState.sentKeys}
        liveStatusByHash={downloadQueueState.liveStatusByHash}
        batchSending={downloadClientsState.batchSending}
        savedRestoreEl={savedButtonRef}
        downloadsDrawerOpen={s.isDownloadsDrawerOpen}
        onCloseDownloadsDrawer={() => s.setIsDownloadsDrawerOpen(false)}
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
        customQualityProfiles={studio.qualityProfilesState.customProfiles}
        allQualityProfiles={studio.qualityProfilesState.allProfiles}
        releaseRules={studio.releaseRulesState.rules}
        bypassReleaseRules={studio.releaseRulesState.bypassRules}
        onToggleBypassReleaseRules={studio.releaseRulesState.toggleBypassRules}
        onAddBlockedGroup={studio.releaseRulesState.addBlockedGroup}
        onRemoveBlockedGroup={studio.releaseRulesState.removeBlockedGroup}
        onAddBlockedKeyword={studio.releaseRulesState.addBlockedKeyword}
        onRemoveBlockedKeyword={studio.releaseRulesState.removeBlockedKeyword}
        onSelectQualityPreset={handleQualityPresetChange}
        onDuplicateQualityProfile={studio.qualityProfilesState.duplicateProfile}
        onUpdateQualityProfile={studio.qualityProfilesState.updateProfile}
        onDeleteQualityProfile={studio.qualityProfilesState.deleteProfile}
        onUnhideKeys={hiddenReleasesState.unhideKeys}
        onClearAllHidden={() => {
          hiddenReleasesState.clearHidden();
          notifyInfo("Cleared all hidden releases");
        }}
        studioModalOpen={studio.studioModalOpen}
        studioInitialTab={studio.studioInitialTab}
        onCloseStudioModal={studio.closeStudio}
        studioResults={results}
        onImportBackup={handleImportBackup}
        backupRestoreEl={backupButtonRef}
      />
    </div>
  );
});

export default JackettSearch;
