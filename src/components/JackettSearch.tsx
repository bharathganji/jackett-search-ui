import { memo, useCallback, useMemo } from "react";

import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";

import { useJackettSearch } from "../hooks/useJackettSearch";
import { ErrorDisplay } from "./ErrorDisplay";
import { Header } from "./Header";
import { IndexerChips } from "./IndexerChips";
import { IndexerSelector } from "./IndexerSelector";
import { InfoDisplay } from "./InfoDisplay";
import { ResultsTable } from "./ResultsTable";
import { SearchForm } from "./SearchForm";
import { SearchSuggestions } from "./SearchSuggestions";
import { SkeletonLoader } from "./SkeletonLoader";

// JackettSearch component for searching and displaying results
const JackettSearch = memo(() => {
  const {
    results,
    loading,
    error,
    info,
    hasSearched,
    activeSearchQuery,
    indexerSelection,
    setIndexerSelection,
    indexers,
    indexersLoading,
    indexersError,
    refetchIndexers,
    indexerStatuses,
    selectedIndexerFilters,
    handleIndexerFilterToggle,
    handleClearIndexerFilters,
    fetchDataJackettWrapper,
    handleRetryFailedIndexers,
    cancelSearch,
    handleCopy,
    searchFormRef,
  } = useJackettSearch();

  const handleRetrySearch = useCallback(() => {
    fetchDataJackettWrapper();
  }, [fetchDataJackettWrapper]);

  const handleSuggestionClick = useCallback(
    (suggestion: string) => {
      searchFormRef.current?.setQuery(suggestion);
      fetchDataJackettWrapper(suggestion);
    },
    [fetchDataJackettWrapper, searchFormRef]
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

  return (
    <div className="min-h-screen bg-background selection:bg-primary/20">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:rounded-md focus:bg-primary focus:text-primary-foreground focus:font-semibold focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
      >
        Skip to main content
      </a>
      <div className="flex flex-col w-full max-w-7xl mx-auto gap-6 sm:gap-12 p-3 sm:p-8 animate-fadeIn">
        <div className="w-full max-w-4xl mx-auto">
          <Header />
        </div>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex flex-col w-full gap-6 sm:gap-12 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
        >
          {/* Unified Search Console */}
          <div className="flex flex-col w-full max-w-4xl mx-auto gap-4 sm:gap-8">
            <SearchForm
              ref={searchFormRef}
              onSubmit={fetchDataJackettWrapper}
              onCancel={cancelSearch}
              loading={loading}
            />

            {error && (
              <div className="w-full">
                <ErrorDisplay error={error} onRetry={handleRetrySearch} />
              </div>
            )}
            {info && (
              <div className="w-full">
                <InfoDisplay message={info} variant="info" />
              </div>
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
              />
            </div>
          </div>

          {loading && results.length === 0 && (
            <div className="p-2 sm:p-4 animate-fadeIn">
              <SkeletonLoader rows={10} />
            </div>
          )}

          {results.length > 0 ? (
            <div className="space-y-6 sm:space-y-8">
              <ResultsTable
                results={results}
                onCopy={handleCopy}
                indexers={indexers}
                selectedIndexerFilters={selectedIndexerFilters}
                searchQuery={activeSearchQuery}
                onClearIndexerFilters={handleClearIndexerFilters}
                isStreaming={loading}
              />
              <div className="max-w-4xl mx-auto w-full">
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
            </div>
          ) : (
            !loading && (
              <div className="max-w-4xl mx-auto w-full animate-fadeIn">
                <SearchSuggestions onSuggestionClick={handleSuggestionClick} />
              </div>
            )
          )}
        </main>
      </div>
    </div>
  );
});

export default JackettSearch;
