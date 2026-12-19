import { Suspense, memo } from "react";

import { useJackettSearchShell } from "@/hooks/useJackettSearchShell";

import { ErrorDisplay } from "./ErrorDisplay";
import { Header } from "./Header";
import { IndexerSelector } from "./IndexerSelector";
import { SearchForm } from "./SearchForm";
import { SkeletonLoader } from "./SkeletonLoader";
import {
  DownloadsSubsystemController,
  InfoDisplay,
  JackettDrawers,
  SearchPipelineController,
  SearchSuggestions,
  StudioAndListsController,
  preloadResultsChunks,
} from "./jackettLazyChunks";
import { SearchStatusBar } from "./search/SearchStatusBar";

const EMPTY_SET = new Set<string>();
const NOOP = () => {};
const NOOP_QUEUE_ACTION = async () => false;

const JackettSearch = memo(() => {
  const s = useJackettSearchShell();

  const isSearchActive =
    s.hasSearched || s.loading || s.results.length > 0 || Boolean(s.error);
  const studioModalOpen = s.studioSnapshot?.studio.studioModalOpen ?? false;
  const shouldMountStudio =
    s.searchPipelineMounted ||
    s.savedDrawerOpen ||
    s.backupModalOpen ||
    Boolean(s.pendingStudioTab);
  const shouldMountDrawers =
    s.savedDrawerOpen ||
    s.isDownloadsDrawerOpen ||
    s.backupModalOpen ||
    studioModalOpen;

  const downloadClientsState = s.downloadsSnapshot?.downloadClientsState;
  const downloadQueueState = s.downloadsSnapshot?.downloadQueueState;
  const sendSingle = downloadClientsState?.hasRemoteClient
    ? downloadClientsState.sendSingle
    : undefined;
  const sendBatch = downloadClientsState?.hasRemoteClient
    ? downloadClientsState.sendBatch
    : undefined;
  const savedCount =
    s.studioSnapshot?.savedTorrentsState.savedTorrents.length ??
    s.initialSavedCount;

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
            onResetHome={s.handleClearAllSearch}
            showHomeAction={isSearchActive}
            savedCount={savedCount}
            onOpenSaved={() => s.setSavedDrawerOpen(true)}
            savedButtonRef={s.savedButtonRef}
            downloadsButtonRef={s.downloadsButtonRef}
            backupButtonRef={s.backupButtonRef}
            savedSearches={s.savedSearchesState.savedSearches}
            onApplySavedSearch={s.handleApplySavedSearch}
            onUpdateSavedSearch={s.savedSearchesState.updateSavedSearch}
            onDeleteSavedSearch={s.savedSearchesState.deleteSavedSearch}
            canUpdateCurrentFilters={isSearchActive}
            onGetCurrentSearchState={s.buildCurrentUrlState}
            onOpenDownloadsQueue={
              downloadClientsState?.hasRemoteClient
                ? () => s.setIsDownloadsDrawerOpen(true)
                : undefined
            }
            downloadsActiveCount={downloadQueueState?.downloadingCount ?? 0}
            downloadsTotalCount={downloadQueueState?.torrents.length ?? 0}
            onOpenBackup={() => {
              s.setDownloadsMounted(true);
              s.setBackupModalOpen(true);
            }}
            {...(downloadClientsState
              ? {
                  downloadClients: downloadClientsState.clients,
                  activeDownloadClient: downloadClientsState.activeClient,
                  selectedDownloadClientId:
                    downloadClientsState.selectedClientId,
                  onSelectDownloadClient:
                    downloadClientsState.setSelectedClientId,
                  downloadCategory: downloadClientsState.category,
                  onDownloadCategoryChange: downloadClientsState.setCategory,
                  downloadTags: downloadClientsState.tags,
                  onDownloadTagsChange: downloadClientsState.setTags,
                  downloadSavePath: downloadClientsState.savePath,
                  onDownloadSavePathChange: downloadClientsState.setSavePath,
                  downloadRoutingRules: downloadClientsState.activeRoutingRules,
                  onSetDownloadRoutingRule: downloadClientsState.setRoutingRule,
                  onClearAllDownloadRoutingRules:
                    downloadClientsState.clearAllRoutingRules,
                  downloadPaused: downloadClientsState.paused,
                  onDownloadPausedChange: downloadClientsState.setPaused,
                  onRefreshDownloadClients: downloadClientsState.refreshClients,
                  downloadClientsRefreshing: downloadClientsState.refreshing,
                  downloadClientsError: downloadClientsState.error,
                }
              : {})}
          />
        </div>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex flex-col w-full gap-5 sm:gap-7 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
        >
          <div className="flex flex-col w-full max-w-4xl mx-auto gap-4 sm:gap-6">
            <SearchForm
              ref={s.searchFormRef}
              initialValue={s.initialUrlState.q}
              indexers={s.indexersState.indexers}
              onSubmit={s.handleSubmitQuery}
              onBrowseLatest={() => s.handleBrowseWithPreload()}
              onCancel={s.handleCancelSearch}
              loading={s.loading}
              selectedCategories={s.selectedCategories}
              onCategoriesChange={s.handleCategoriesChange}
              structuredParams={s.structuredParams}
              onStructuredParamsChange={s.setStructuredParamsState}
              savedSearches={s.savedSearchesState.savedSearches}
              onApplySavedSearch={s.handleApplySavedSearch}
              onDeleteSavedSearch={s.savedSearchesState.deleteSavedSearch}
              onReplayRecentSearch={s.handleReplayRecentSearch}
              onSaveRecentSearch={s.handleSaveRecentSearch}
              onInputFocus={preloadResultsChunks}
            />

            {s.error && (
              <div className="w-full">
                <ErrorDisplay error={s.error} onRetry={s.handleSubmitQuery} />
              </div>
            )}
            {s.info && (
              <Suspense fallback={null}>
                <div className="w-full">
                  <InfoDisplay message={s.info} variant="info" />
                </div>
              </Suspense>
            )}

            {s.statusBarState.summary && (s.loading || s.hasSearched) && (
              <SearchStatusBar
                statusSummary={s.statusBarState.summary}
                loading={s.loading}
                browseLabel={s.statusBarState.browseLabel}
                onRetryFailed={(ids) =>
                  s.pipelineActionsRef.current?.handleRetryFailedIndexers(ids)
                }
                onClearSearch={s.handleClearAllSearch}
              />
            )}

            <div className="mb-2 sm:mb-0">
              <IndexerSelector
                indexers={s.indexersState.indexers}
                healthOverrides={s.indexersState.healthOverrides}
                loading={s.indexersState.loading}
                error={s.indexersState.error}
                selectionState={s.indexerSelection}
                onSelectionChange={s.setIndexerSelection}
                onRefetch={s.refetchIndexers}
                onIndexerTested={s.indexersState.updateIndexerFromTest}
                profiles={s.indexerProfilesState.profiles}
                onCreateProfile={s.indexerProfilesState.createProfile}
                onRenameProfile={s.indexerProfilesState.renameProfile}
                onDeleteProfile={s.indexerProfilesState.deleteProfile}
                onProfileNotice={s.notifyInfo}
              />
            </div>
          </div>

          {s.searchPipelineMounted ? (
            <Suspense
              fallback={
                s.loading ? (
                  <div className="p-2 sm:p-4 animate-fadeIn">
                    <SkeletonLoader rows={10} />
                  </div>
                ) : null
              }
            >
              <SearchPipelineController
                initialUrlState={s.initialUrlState}
                stateRef={s.stateRef}
                initialMountRanRef={s.initialMountRanRef}
                searchFormRef={s.searchFormRef}
                actionsRef={s.pipelineActionsRef}
                onReady={s.handlePipelineReady}
                onStatusSummaryChange={s.handleStatusSummaryChange}
                results={s.results}
                setResults={s.setResults}
                loading={s.loading}
                setLoading={s.setLoading}
                error={s.error}
                setError={s.setError}
                setInfo={s.setInfo}
                hasSearched={s.hasSearched}
                setHasSearched={s.setHasSearched}
                indexers={s.indexersState.indexers}
                indexersLoaded={s.indexersState.hasLoaded}
                indexerSelection={s.indexerSelection}
                persistedIndexerSelection={s.persistedIndexerSelection}
                setIndexerSelection={s.setIndexerSelection}
                setPersistedIndexerSelection={s.setPersistedIndexerSelection}
                setUrlIndexerOverride={s.setUrlIndexerOverride}
                activeSearchQuery={s.activeSearchQuery}
                setActiveSearchQuery={s.setActiveSearchQuery}
                searchMode={s.searchMode}
                setSearchMode={s.setSearchMode}
                selectedCategories={s.selectedCategories}
                setSelectedCategories={s.setSelectedCategories}
                selectedIndexerFilters={s.selectedIndexerFilters}
                setSelectedIndexerFilters={s.setSelectedIndexerFilters}
                filterInput={s.filterInput}
                setFilterInputState={s.setFilterInputState}
                sortField={s.sortField}
                setSortFieldState={s.setSortFieldState}
                sortDirection={s.sortDirection}
                setSortDirectionState={s.setSortDirectionState}
                qualityPreset={s.qualityPreset}
                setQualityPresetState={s.setQualityPresetState}
                structuredParams={s.structuredParams}
                setStructuredParamsState={s.setStructuredParamsState}
                facetFilters={s.facetFilters}
                setFacetFiltersState={s.setFacetFiltersState}
                addToRecentSearches={s.addToRecentSearches}
                savedSearches={s.savedSearchesState.savedSearches}
                saveSearch={s.savedSearchesState.saveSearch}
                deleteSavedSearch={s.savedSearchesState.deleteSavedSearch}
                recordSavedSearchRun={s.savedSearchesState.recordSavedSearchRun}
                onSaveRecentSearch={s.handleSaveRecentSearch}
                onOpenStudioFallback={(tab) =>
                  s.setPendingStudioTab(tab ?? "profiles")
                }
                downloadsSnapshot={s.downloadsSnapshot}
                studioSnapshot={s.studioSnapshot}
              />
            </Suspense>
          ) : (
            !s.loading && (
              <Suspense fallback={null}>
                <div className="max-w-4xl mx-auto w-full animate-fadeIn">
                  <SearchSuggestions
                    onSuggestionClick={s.handleSuggestionClick}
                    onBrowseLatest={s.handleBrowseWithPreload}
                    onReplayRecentSearch={s.handleReplayRecentSearch}
                    onSaveRecentSearch={s.handleSaveRecentSearch}
                    savedSearches={s.savedSearchesState.savedSearches}
                    onApplySavedSearch={s.handleApplySavedSearchState}
                    onDeleteSavedSearch={s.savedSearchesState.deleteSavedSearch}
                  />
                </div>
              </Suspense>
            )
          )}
        </main>
      </div>

      {s.downloadsMounted && (
        <Suspense fallback={null}>
          <DownloadsSubsystemController
            isDownloadsDrawerOpen={s.isDownloadsDrawerOpen}
            onSnapshot={s.setDownloadsSnapshot}
          />
        </Suspense>
      )}

      {shouldMountStudio && (
        <Suspense fallback={null}>
          <StudioAndListsController onSnapshot={s.setStudioSnapshot} />
        </Suspense>
      )}

      {shouldMountDrawers && (
        <Suspense fallback={null}>
          <JackettDrawers
            savedDrawerOpen={s.savedDrawerOpen}
            onCloseSavedDrawer={() => s.setSavedDrawerOpen(false)}
            savedTorrents={
              s.studioSnapshot?.savedTorrentsState.savedTorrents ?? []
            }
            onRemoveSaved={
              s.studioSnapshot?.savedTorrentsState.removeSaved ?? NOOP
            }
            onClearSaved={
              s.studioSnapshot?.savedTorrentsState.clearSaved ?? NOOP
            }
            onUpdateSavedMeta={
              s.studioSnapshot?.savedTorrentsState.updateSavedMeta
            }
            onCopy={s.handleCopyFallback}
            onBulkCopyMagnets={s.handleBulkCopyFallback}
            onExportMagnetsTxt={s.handleExportTxtFallback}
            onSendToClient={sendSingle}
            onBulkSendToClient={sendBatch}
            activeClientName={downloadClientsState?.activeClient?.name}
            downloadRouting={s.downloadsSnapshot?.downloadRouting}
            downloadClientPrefs={downloadClientsState?.downloadClientPrefs}
            sendingKeys={downloadClientsState?.sendingKeys ?? EMPTY_SET}
            sentKeys={downloadClientsState?.sentKeys ?? EMPTY_SET}
            liveBadgeByHash={downloadQueueState?.liveBadgeByHash}
            batchSending={downloadClientsState?.batchSending ?? false}
            savedRestoreEl={s.savedButtonRef}
            downloadsDrawerOpen={s.isDownloadsDrawerOpen}
            onCloseDownloadsDrawer={() => s.setIsDownloadsDrawerOpen(false)}
            queueTorrents={downloadQueueState?.torrents ?? []}
            queueTelemetry={downloadQueueState?.telemetry}
            queueAltSpeedPending={downloadQueueState?.altSpeedPending}
            queueLoading={downloadQueueState?.loading ?? false}
            queueError={downloadQueueState?.error ?? null}
            queueActionPendingHashes={
              downloadQueueState?.actionPendingHashes ?? EMPTY_SET
            }
            onRefreshQueue={downloadQueueState?.refresh ?? NOOP}
            onQueueAction={
              downloadQueueState?.performAction ?? NOOP_QUEUE_ACTION
            }
            onQueueBulkAction={downloadQueueState?.performBulkAction}
            onToggleAltSpeed={downloadQueueState?.toggleAltSpeed}
            downloadsRestoreEl={s.downloadsButtonRef}
            backupModalOpen={s.backupModalOpen}
            onCloseBackupModal={() => s.setBackupModalOpen(false)}
            indexerProfiles={s.indexerProfilesState.profiles}
            savedSearches={s.savedSearchesState.savedSearches}
            hiddenReleases={
              s.studioSnapshot?.hiddenReleasesState.hiddenReleases ?? []
            }
            qualityPreset={s.qualityPreset}
            customQualityProfiles={
              s.studioSnapshot?.studio.qualityProfilesState.customProfiles
            }
            allQualityProfiles={
              s.studioSnapshot?.studio.qualityProfilesState.allProfiles
            }
            releaseRules={s.studioSnapshot?.studio.releaseRulesState.rules}
            bypassReleaseRules={
              s.studioSnapshot?.studio.releaseRulesState.bypassRules
            }
            onToggleBypassReleaseRules={
              s.studioSnapshot?.studio.releaseRulesState.toggleBypassRules
            }
            onAddBlockedGroup={
              s.studioSnapshot?.studio.releaseRulesState.addBlockedGroup
            }
            onRemoveBlockedGroup={
              s.studioSnapshot?.studio.releaseRulesState.removeBlockedGroup
            }
            onAddBlockedKeyword={
              s.studioSnapshot?.studio.releaseRulesState.addBlockedKeyword
            }
            onRemoveBlockedKeyword={
              s.studioSnapshot?.studio.releaseRulesState.removeBlockedKeyword
            }
            onSelectQualityPreset={
              s.pipelineActionsRef.current?.handleQualityPresetChange ??
              s.setQualityPresetState
            }
            onDuplicateQualityProfile={
              s.studioSnapshot?.studio.qualityProfilesState.duplicateProfile
            }
            onUpdateQualityProfile={
              s.studioSnapshot?.studio.qualityProfilesState.updateProfile
            }
            onDeleteQualityProfile={
              s.studioSnapshot?.studio.qualityProfilesState.deleteProfile
            }
            onUnhideKeys={s.studioSnapshot?.hiddenReleasesState.unhideKeys}
            onClearAllHidden={() => {
              s.studioSnapshot?.hiddenReleasesState.clearHidden();
              s.notifyInfo("Cleared all hidden releases");
            }}
            studioModalOpen={studioModalOpen}
            studioInitialTab={s.studioSnapshot?.studio.studioInitialTab}
            onCloseStudioModal={s.studioSnapshot?.studio.closeStudio}
            studioResults={s.results}
            onImportBackup={s.handleImportBackup}
            backupRestoreEl={s.backupButtonRef}
          />
        </Suspense>
      )}
    </div>
  );
});

export default JackettSearch;
