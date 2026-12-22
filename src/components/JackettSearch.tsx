import { Suspense, memo, useCallback, useEffect, useMemo } from "react";

import {
  DownloadsProvider,
  useDownloadClientsState,
  useDownloadsActions,
  useDownloadsUi,
} from "@/contexts/DownloadsContext";
import {
  StudioProvider,
  useStudioActions,
  useStudioSnapshot,
  useStudioUi,
} from "@/contexts/StudioContext";
import { useJackettSearchShell } from "@/hooks/useJackettSearchShell";
import type { JackettBackupPayload } from "@/lib/backupUtils";

import { Header } from "./Header";
import { IncognitoBanner } from "./IncognitoBanner";
import { IndexerSelector } from "./IndexerSelector";
import { SearchForm } from "./SearchForm";
import {
  DownloadsSubsystemController,
  ErrorDisplay,
  InfoDisplay,
  JackettDrawers,
  SearchPipelineController,
  SearchStatusBar,
  SearchSuggestions,
  SkeletonLoader,
  StudioAndListsController,
  preloadResultsChunks,
} from "./jackettLazyChunks";

type ShellState = ReturnType<typeof useJackettSearchShell>;

const JackettSubsystemsAndDrawers = memo(function JackettSubsystemsAndDrawers({
  s,
}: {
  s: ShellState;
}) {
  const downloadsUi = useDownloadsUi();
  const downloadsActions = useDownloadsActions();
  const clientsSlice = useDownloadClientsState();
  const studioUi = useStudioUi();
  const studioSnapshot = useStudioSnapshot();

  useEffect(() => {
    if (s.searchPipelineMounted) {
      downloadsActions?.mountDownloads();
    }
  }, [downloadsActions, s.searchPipelineMounted]);

  const shouldMountStudio =
    s.searchPipelineMounted ||
    Boolean(studioUi?.savedDrawerOpen) ||
    Boolean(studioUi?.backupModalOpen) ||
    Boolean(studioUi?.pendingStudioTab);

  const shouldMountDrawers =
    Boolean(studioUi?.savedDrawerOpen) ||
    Boolean(downloadsUi?.isDownloadsDrawerOpen) ||
    Boolean(studioUi?.backupModalOpen) ||
    Boolean(studioUi?.studioModalOpen);

  const handleImportBackup = useCallback(
    (payload: JackettBackupPayload, mode: "merge" | "replace") => {
      void import("@/lib/shellFallbackActions").then((m) =>
        m.applyShellBackupImport(payload, mode, {
          importProfiles: s.indexerProfilesState.importProfiles,
          importSavedSearches: s.savedSearchesState.importSavedSearches,
          importSavedTorrents:
            studioSnapshot?.savedTorrentsState.importSavedTorrents,
          importHiddenReleases:
            studioSnapshot?.hiddenReleasesState.importHiddenReleases,
          importCustomProfiles:
            studioSnapshot?.studio.qualityProfilesState.importCustomProfiles,
          importReleaseRules:
            studioSnapshot?.studio.releaseRulesState.importReleaseRules,
          importDownloadClientPrefs:
            clientsSlice?.downloadClientsState.importDownloadClientPrefs,
          setQualityPreset: s.handleSelectQualityPreset,
          notifyInfo: s.notifyInfo,
        })
      );
    },
    [
      clientsSlice?.downloadClientsState.importDownloadClientPrefs,
      s.handleSelectQualityPreset,
      s.indexerProfilesState.importProfiles,
      s.notifyInfo,
      s.savedSearchesState.importSavedSearches,
      studioSnapshot?.hiddenReleasesState.importHiddenReleases,
      studioSnapshot?.savedTorrentsState.importSavedTorrents,
      studioSnapshot?.studio.qualityProfilesState.importCustomProfiles,
      studioSnapshot?.studio.releaseRulesState.importReleaseRules,
    ]
  );

  return (
    <>
      {downloadsUi?.downloadsMounted && (
        <Suspense fallback={null}>
          <DownloadsSubsystemController
            isDownloadsDrawerOpen={downloadsUi.isDownloadsDrawerOpen}
          />
        </Suspense>
      )}

      {shouldMountStudio && (
        <Suspense fallback={null}>
          <StudioAndListsController />
        </Suspense>
      )}

      {shouldMountDrawers && (
        <Suspense fallback={null}>
          <JackettDrawers
            onCopy={s.handleCopyFallback}
            onBulkCopyMagnets={s.handleBulkCopyFallback}
            onExportMagnetsTxt={s.handleExportTxtFallback}
            indexerProfiles={s.indexerProfilesState.profiles}
            savedSearches={s.savedSearchesState.savedSearches}
            qualityPreset={s.qualityPreset}
            onSelectQualityPreset={s.handleSelectQualityPreset}
            studioResults={s.results}
            onImportBackup={handleImportBackup}
            onNotifyInfo={s.notifyInfo}
          />
        </Suspense>
      )}
    </>
  );
});

const JackettSearchShellView = memo(function JackettSearchShellView({
  s,
}: {
  s: ShellState;
}) {
  const downloadsActions = useDownloadsActions();
  const studioActions = useStudioActions();

  const isSearchActive =
    s.hasSearched || s.loading || s.results.length > 0 || Boolean(s.error);

  const showStatusBar = Boolean(
    s.statusBarState.summary && (s.loading || s.hasSearched)
  );
  const isStatusBarShowingCancelled = Boolean(
    showStatusBar &&
    !s.loading &&
    s.statusBarState.summary &&
    s.statusBarState.summary.cancelled > 0
  );
  const showInfoBanner = Boolean(
    s.info &&
    !(isStatusBarShowingCancelled && s.info === "Search cancelled by user")
  );

  const handleOpenBackup = useCallback(() => {
    downloadsActions?.mountDownloads();
    studioActions?.openBackupModal();
  }, [downloadsActions, studioActions]);

  const handleExitIncognitoFromBanner = useCallback(() => {
    s.exitIncognito({ restoreToggleFocus: true });
  }, [s]);

  const pipelineLifecycle = useMemo(
    () => ({
      initialUrlState: s.initialUrlState,
      stateRef: s.stateRef,
      initialMountRanRef: s.initialMountRanRef,
      searchFormRef: s.searchFormRef,
      actionsRef: s.pipelineActionsRef,
      onReady: s.handlePipelineReady,
      onStatusSummaryChange: s.handleStatusSummaryChange,
      isIncognito: s.isIncognito,
    }),
    [
      s.handlePipelineReady,
      s.handleStatusSummaryChange,
      s.initialMountRanRef,
      s.initialUrlState,
      s.isIncognito,
      s.pipelineActionsRef,
      s.searchFormRef,
      s.stateRef,
    ]
  );

  const pipelineSearchState = useMemo(
    () => ({
      results: s.results,
      setResults: s.setResults,
      loading: s.loading,
      setLoading: s.setLoading,
      error: s.error,
      setError: s.setError,
      setInfo: s.setInfo,
      hasSearched: s.hasSearched,
      setHasSearched: s.setHasSearched,
      activeSearchQuery: s.activeSearchQuery,
      setActiveSearchQuery: s.setActiveSearchQuery,
      searchMode: s.searchMode,
      setSearchMode: s.setSearchMode,
    }),
    [
      s.activeSearchQuery,
      s.error,
      s.hasSearched,
      s.loading,
      s.results,
      s.searchMode,
      s.setActiveSearchQuery,
      s.setError,
      s.setHasSearched,
      s.setInfo,
      s.setLoading,
      s.setResults,
      s.setSearchMode,
    ]
  );

  const pipelineIndexerState = useMemo(
    () => ({
      indexers: s.indexersState.indexers,
      indexersLoaded: s.indexersState.hasLoaded,
      indexerSelection: s.indexerSelection,
      persistedIndexerSelection: s.persistedIndexerSelection,
      setIndexerSelection: s.setIndexerSelection,
      setPersistedIndexerSelection: s.setPersistedIndexerSelection,
      setUrlIndexerOverride: s.setUrlIndexerOverride,
      selectedCategories: s.selectedCategories,
      setSelectedCategories: s.setSelectedCategories,
      selectedIndexerFilters: s.selectedIndexerFilters,
      setSelectedIndexerFilters: s.setSelectedIndexerFilters,
    }),
    [
      s.indexerSelection,
      s.indexersState.hasLoaded,
      s.indexersState.indexers,
      s.persistedIndexerSelection,
      s.selectedCategories,
      s.selectedIndexerFilters,
      s.setIndexerSelection,
      s.setPersistedIndexerSelection,
      s.setSelectedCategories,
      s.setSelectedIndexerFilters,
      s.setUrlIndexerOverride,
    ]
  );

  const pipelineFilterSortState = useMemo(
    () => ({
      filterInput: s.filterInput,
      setFilterInputState: s.setFilterInputState,
      sortField: s.sortField,
      setSortFieldState: s.setSortFieldState,
      sortDirection: s.sortDirection,
      setSortDirectionState: s.setSortDirectionState,
      qualityPreset: s.qualityPreset,
      setQualityPresetState: s.setQualityPresetState,
      structuredParams: s.structuredParams,
      setStructuredParamsState: s.setStructuredParamsState,
      facetFilters: s.facetFilters,
      setFacetFiltersState: s.setFacetFiltersState,
    }),
    [
      s.facetFilters,
      s.filterInput,
      s.qualityPreset,
      s.setFacetFiltersState,
      s.setFilterInputState,
      s.setQualityPresetState,
      s.setSortDirectionState,
      s.setSortFieldState,
      s.setStructuredParamsState,
      s.sortDirection,
      s.sortField,
      s.structuredParams,
    ]
  );

  const pipelineSavedAndRecent = useMemo(
    () => ({
      addToRecentSearches: s.addToRecentSearches,
      savedSearches: s.savedSearchesState.savedSearches,
      saveSearch: s.savedSearchesState.saveSearch,
      deleteSavedSearch: s.savedSearchesState.deleteSavedSearch,
      recordSavedSearchRun: s.savedSearchesState.recordSavedSearchRun,
      onSaveRecentSearch: s.handleSaveRecentSearch,
    }),
    [
      s.addToRecentSearches,
      s.handleSaveRecentSearch,
      s.savedSearchesState.deleteSavedSearch,
      s.savedSearchesState.recordSavedSearchRun,
      s.savedSearchesState.saveSearch,
      s.savedSearchesState.savedSearches,
    ]
  );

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
            savedSearches={s.savedSearchesState.savedSearches}
            onApplySavedSearch={s.handleApplySavedSearch}
            onUpdateSavedSearch={s.savedSearchesState.updateSavedSearch}
            onDeleteSavedSearch={s.savedSearchesState.deleteSavedSearch}
            onRecordSavedSearchCheck={
              s.savedSearchesState.recordSavedSearchCheck
            }
            onRecordSavedSearchChecksBatch={
              s.savedSearchesState.recordSavedSearchChecksBatch
            }
            canUpdateCurrentFilters={isSearchActive}
            onGetCurrentSearchState={s.buildCurrentUrlState}
            onOpenBackup={handleOpenBackup}
            isIncognito={s.isIncognito}
            onToggleIncognito={s.toggleIncognito}
            incognitoButtonRef={s.incognitoButtonRef}
          />
        </div>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex flex-col w-full gap-5 sm:gap-7 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
        >
          <div className="flex flex-col w-full max-w-4xl mx-auto gap-4 sm:gap-6">
            {s.isIncognito && (
              <IncognitoBanner onExit={handleExitIncognitoFromBanner} />
            )}
            <SearchForm
              ref={s.searchFormRef}
              initialValue={s.initialUrlState.q}
              indexers={s.indexersState.indexers}
              onSubmit={s.handleSubmitQuery}
              onBrowseLatest={s.handleBrowseWithPreload}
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
              <Suspense fallback={null}>
                <div className="w-full">
                  <ErrorDisplay error={s.error} onRetry={s.handleSubmitQuery} />
                </div>
              </Suspense>
            )}
            {showInfoBanner && s.info && (
              <Suspense fallback={null}>
                <div className="w-full">
                  <InfoDisplay message={s.info} variant="info" />
                </div>
              </Suspense>
            )}

            {showStatusBar && s.statusBarState.summary && (
              <Suspense fallback={null}>
                <SearchStatusBar
                  statusSummary={s.statusBarState.summary}
                  loading={s.loading}
                  browseLabel={s.statusBarState.browseLabel}
                  onRetryFailed={s.handleRetryFailedIndexers}
                  onClearSearch={s.handleClearAllSearch}
                />
              </Suspense>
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
                  <Suspense fallback={null}>
                    <div className="p-2 sm:p-4 animate-fadeIn">
                      <SkeletonLoader rows={10} />
                    </div>
                  </Suspense>
                ) : null
              }
            >
              <SearchPipelineController
                lifecycle={pipelineLifecycle}
                searchState={pipelineSearchState}
                indexerState={pipelineIndexerState}
                filterSortState={pipelineFilterSortState}
                savedAndRecent={pipelineSavedAndRecent}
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

      <JackettSubsystemsAndDrawers s={s} />
    </div>
  );
});

const JackettSearch = memo(() => {
  const s = useJackettSearchShell();

  return (
    <DownloadsProvider initialMounted={s.hasInitialUrlSearch}>
      <StudioProvider>
        <JackettSearchShellView s={s} />
      </StudioProvider>
    </DownloadsProvider>
  );
});

export default JackettSearch;
