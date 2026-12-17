import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  RotateCcw,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";

import { useJackettSearch } from "../hooks/useJackettSearch";
import { ErrorDisplay } from "./ErrorDisplay";
import { Header } from "./Header";
import { IndexerSelector } from "./IndexerSelector";
import { SearchForm } from "./SearchForm";
import { SearchSuggestions } from "./SearchSuggestions";
import { SkeletonLoader } from "./SkeletonLoader";

const InfoDisplay = lazy(() =>
  import("./InfoDisplay").then((m) => ({ default: m.InfoDisplay }))
);

const loadIndexerChips = () =>
  import("./IndexerChips").then((m) => ({ default: m.IndexerChips }));
const loadResultsTable = () =>
  import("./ResultsTable").then((m) => ({ default: m.ResultsTable }));
const loadSavedTorrentsDrawer = () =>
  import("./SavedTorrentsDrawer").then((m) => ({
    default: m.SavedTorrentsDrawer,
  }));
const loadZeroResultsState = () =>
  import("./ZeroResultsState").then((m) => ({
    default: m.ZeroResultsState,
  }));

const IndexerChips = lazy(loadIndexerChips);
const ResultsTable = lazy(loadResultsTable);
const SavedTorrentsDrawer = lazy(loadSavedTorrentsDrawer);
const ZeroResultsState = lazy(loadZeroResultsState);

function preloadResultsChunks() {
  void loadIndexerChips();
  void loadResultsTable();
}

// JackettSearch component for searching and displaying results
const JackettSearch = memo(() => {
  const {
    results,
    loading,
    error,
    info,
    hasSearched,
    activeSearchQuery,
    initialQuery,
    indexerSelection,
    setIndexerSelection,
    selectedCategories,
    setSelectedCategories,
    indexers,
    indexersLoading,
    indexersError,
    refetchIndexers,
    indexerStatuses,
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
    fetchDataJackettWrapper,
    handleSearchAllIndexers,
    handleClearSearch,
    handleRetryFailedIndexers,
    cancelSearch,
    handleCopy,
    handleBulkCopyMagnets,
    handleExportMagnetsTxt,
    handleCopySearchLink,
    applySearchState,
    buildUrlState,
    notifyInfo,
    savedTorrentsState,
    indexerProfilesState,
    savedSearchesState,
    downloadClientsState,
    searchFormRef,
  } = useJackettSearch();

  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const savedButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (loading || initialQuery.trim()) {
      preloadResultsChunks();
    }
  }, [initialQuery, loading]);

  const handleSearchSubmit = useCallback(
    (query: string) => {
      preloadResultsChunks();
      fetchDataJackettWrapper(query);
    },
    [fetchDataJackettWrapper]
  );

  const handleRetrySearch = useCallback(() => {
    preloadResultsChunks();
    fetchDataJackettWrapper();
  }, [fetchDataJackettWrapper]);

  const handleSuggestionClick = useCallback(
    (suggestion: string) => {
      preloadResultsChunks();
      searchFormRef.current?.setQuery(suggestion);
      fetchDataJackettWrapper(suggestion);
    },
    [fetchDataJackettWrapper, searchFormRef]
  );

  const handleClearCategoryAndSearch = useCallback(() => {
    setSelectedCategories([]);
    if (activeSearchQuery.trim()) {
      preloadResultsChunks();
      fetchDataJackettWrapper(activeSearchQuery, { categoriesOverride: [] });
    }
  }, [activeSearchQuery, fetchDataJackettWrapper, setSelectedCategories]);

  const handleOpenSaved = useCallback(() => {
    setSavedDrawerOpen(true);
  }, []);

  const handleSaveSearch = useCallback(
    (name: string) => {
      const saved = savedSearchesState.saveSearch(name, buildUrlState());
      if (saved) {
        notifyInfo(`Saved search "${saved.name}"`);
      }
    },
    [buildUrlState, notifyInfo, savedSearchesState]
  );

  const statusSummary = useMemo(() => {
    const entries = Object.values(indexerStatuses);
    if (entries.length === 0) return null;

    let pending = 0;
    let complete = 0;
    let empty = 0;
    let cancelled = 0;
    const failed: Array<{ indexerId: string; error?: string }> = [];

    for (const entry of entries) {
      if (entry.status === "pending") {
        pending++;
      } else if (entry.status === "complete") {
        complete++;
      } else if (entry.status === "empty") {
        empty++;
      } else if (entry.status === "cancelled") {
        cancelled++;
      } else if (entry.status === "failed") {
        failed.push(
          entry.error !== undefined
            ? { indexerId: entry.indexerId, error: entry.error }
            : { indexerId: entry.indexerId }
        );
      }
    }

    return {
      total: entries.length,
      pending,
      complete,
      empty,
      cancelled,
      succeeded: complete + empty,
      failed,
    };
  }, [indexerStatuses]);

  const showZeroResults =
    hasSearched && !loading && !error && results.length === 0;
  const isSearchActive =
    hasSearched || loading || results.length > 0 || Boolean(error);

  return (
    <div className="relative min-h-[100dvh] bg-background selection:bg-primary/20">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:rounded-md focus:bg-primary focus:text-primary-foreground focus:font-semibold focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
      >
        Skip to main content
      </a>
      <div className="flex flex-col w-full max-w-7xl mx-auto gap-5 sm:gap-7 p-3 sm:p-6 animate-fadeIn">
        <div className="w-full max-w-4xl mx-auto">
          <Header
            onResetHome={handleClearSearch}
            showHomeAction={isSearchActive}
            savedCount={savedTorrentsState.savedTorrents.length}
            onOpenSaved={handleOpenSaved}
            savedButtonRef={savedButtonRef}
            downloadClients={downloadClientsState.clients}
            activeDownloadClient={downloadClientsState.activeClient}
            selectedDownloadClientId={downloadClientsState.selectedClientId}
            onSelectDownloadClient={downloadClientsState.setSelectedClientId}
            downloadCategory={downloadClientsState.category}
            onDownloadCategoryChange={downloadClientsState.setCategory}
            downloadPaused={downloadClientsState.paused}
            onDownloadPausedChange={downloadClientsState.setPaused}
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
              onSubmit={handleSearchSubmit}
              onCancel={cancelSearch}
              loading={loading}
              selectedCategories={selectedCategories}
              onCategoriesChange={setSelectedCategories}
            />

            {error && (
              <div className="w-full">
                <ErrorDisplay error={error} onRetry={handleRetrySearch} />
              </div>
            )}
            {info && (
              <Suspense fallback={null}>
                <div className="w-full">
                  <InfoDisplay message={info} variant="info" />
                </div>
              </Suspense>
            )}

            {/* Live Per-Indexer Search Status Bar (visible even when total results = 0) */}
            {statusSummary && (loading || hasSearched) && (
              <div className="w-full rounded-xl border border-border/60 bg-secondary/20 px-4 py-3 text-xs space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex flex-wrap items-center gap-3"
                  >
                    {loading && statusSummary.pending > 0 ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin"
                          aria-hidden="true"
                        />
                        Searching: {statusSummary.pending} in progress
                      </span>
                    ) : statusSummary.cancelled > 0 ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-muted-foreground">
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        Search cancelled
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-foreground/90">
                        <CheckCircle2
                          className="h-3.5 w-3.5 text-emerald-500"
                          aria-hidden="true"
                        />
                        Search finished
                      </span>
                    )}
                    <span className="text-muted-foreground">
                      Completed: {statusSummary.succeeded}/{statusSummary.total}
                    </span>
                    {statusSummary.empty > 0 && (
                      <span className="text-muted-foreground">
                        Zero matches: {statusSummary.empty}
                      </span>
                    )}
                    {statusSummary.cancelled > 0 && (
                      <span className="text-muted-foreground">
                        Cancelled: {statusSummary.cancelled}
                      </span>
                    )}
                    {statusSummary.failed.length > 0 && (
                      <span className="inline-flex items-center gap-1 font-semibold text-destructive">
                        <AlertTriangle
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        Failed: {statusSummary.failed.length}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {statusSummary.failed.length > 0 && !loading && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2.5 text-xs border-destructive/40 text-destructive hover:bg-destructive/10"
                        onClick={() =>
                          handleRetryFailedIndexers(
                            statusSummary.failed.map((f) => f.indexerId)
                          )
                        }
                      >
                        <RefreshCw
                          className="h-3 w-3 mr-1.5"
                          aria-hidden="true"
                        />
                        Retry failed
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-xs"
                      onClick={handleClearSearch}
                    >
                      <RotateCcw
                        className="h-3 w-3 mr-1.5"
                        aria-hidden="true"
                      />
                      New search
                    </Button>
                  </div>
                </div>

                {statusSummary.failed.length > 0 && (
                  <ul className="space-y-1 border-t border-border/40 pt-2 text-destructive">
                    {statusSummary.failed.map(
                      ({ indexerId, error: errMsg }) => (
                        <li key={indexerId} className="truncate">
                          <span className="font-semibold">{indexerId}:</span>{" "}
                          <span className="text-muted-foreground">
                            {errMsg || "Failed to respond"}
                          </span>
                        </li>
                      )
                    )}
                  </ul>
                )}
              </div>
            )}

            <div className="mb-2 sm:mb-0">
              <IndexerSelector
                indexers={indexers}
                loading={indexersLoading}
                error={indexersError}
                selectionState={indexerSelection}
                onSelectionChange={setIndexerSelection}
                onRefetch={refetchIndexers}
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
                {/* Relocated IndexerChips directly above ResultsTable */}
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
                  searchQuery={activeSearchQuery}
                  onClearIndexerFilters={handleClearIndexerFilters}
                  isStreaming={loading}
                  filterInput={filterInput}
                  onFilterInputChange={setFilterInput}
                  sortField={sortField}
                  sortDirection={sortDirection}
                  onSortChange={handleSortChange}
                  facetFilters={facetFilters}
                  onFacetFiltersChange={setFacetFilters}
                  savedKeys={savedTorrentsState.savedKeys}
                  onToggleSave={savedTorrentsState.toggleSave}
                  onSaveMany={savedTorrentsState.saveMany}
                  onBulkCopyMagnets={handleBulkCopyMagnets}
                  onExportMagnetsTxt={handleExportMagnetsTxt}
                  onCopySearchLink={handleCopySearchLink}
                  onSaveSearch={handleSaveSearch}
                  onSendToClient={
                    downloadClientsState.hasRemoteClient
                      ? downloadClientsState.sendSingle
                      : undefined
                  }
                  onBulkSendToClient={
                    downloadClientsState.hasRemoteClient
                      ? downloadClientsState.sendBatch
                      : undefined
                  }
                  activeClientName={downloadClientsState.activeClient?.name}
                  sendingKeys={downloadClientsState.sendingKeys}
                  sentKeys={downloadClientsState.sentKeys}
                  batchSending={downloadClientsState.batchSending}
                />
              </div>
            </Suspense>
          ) : showZeroResults ? (
            <Suspense fallback={null}>
              <div className="max-w-4xl mx-auto w-full animate-fadeIn">
                <ZeroResultsState
                  query={activeSearchQuery}
                  searchMode={indexerSelection.searchMode}
                  selectedIndexerCount={
                    indexerSelection.selectedIndexers.length
                  }
                  selectedCategories={selectedCategories}
                  failedIndexers={statusSummary?.failed ?? []}
                  onBroadenQuery={handleSuggestionClick}
                  onSearchAllIndexers={handleSearchAllIndexers}
                  onRetryFailed={handleRetryFailedIndexers}
                  onClearSearch={handleClearSearch}
                  onClearCategory={handleClearCategoryAndSearch}
                />
              </div>
            </Suspense>
          ) : (
            !loading && (
              <div className="max-w-4xl mx-auto w-full animate-fadeIn">
                <SearchSuggestions
                  onSuggestionClick={handleSuggestionClick}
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

      {/* Persistent Saved Torrents Drawer */}
      {savedDrawerOpen && (
        <Suspense fallback={null}>
          <SavedTorrentsDrawer
            open={savedDrawerOpen}
            onClose={() => setSavedDrawerOpen(false)}
            savedTorrents={savedTorrentsState.savedTorrents}
            onRemove={savedTorrentsState.removeSaved}
            onClearAll={savedTorrentsState.clearSaved}
            onCopySingle={handleCopy}
            onCopyAllMagnets={handleBulkCopyMagnets}
            onExportTxt={handleExportMagnetsTxt}
            onSendToClient={
              downloadClientsState.hasRemoteClient
                ? downloadClientsState.sendSingle
                : undefined
            }
            onBulkSendToClient={
              downloadClientsState.hasRemoteClient
                ? downloadClientsState.sendBatch
                : undefined
            }
            activeClientName={downloadClientsState.activeClient?.name}
            sendingKeys={downloadClientsState.sendingKeys}
            sentKeys={downloadClientsState.sentKeys}
            batchSending={downloadClientsState.batchSending}
            restoreFocusTo={savedButtonRef.current}
          />
        </Suspense>
      )}
    </div>
  );
});

export default JackettSearch;
