import { Suspense, memo, useCallback, useMemo } from "react";

import type { RecentSearchEntry } from "@/hooks/useRecentSearches";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import type { UrlSearchState } from "@/hooks/useUrlSearchState";
import type { IndexerStatusSummary } from "@/lib/indexerStatusSummary";
import type { Indexer, IndexerSelectionState } from "@/types/indexer";
import type {
  IndexerSearchStatus,
  JackettSearchResult,
  StructuredSearchParams,
} from "@/types/search";

import { SkeletonLoader } from "./SkeletonLoader";
import {
  IndexerChips,
  ResultsTable,
  SearchSuggestions,
  ZeroResultsState,
} from "./jackettLazyChunks";
import type {
  ResultsDownloadsGroup,
  ResultsFilterSortGroup,
  ResultsIndexerFilterGroup,
  ResultsQualityAndRulesGroup,
  ResultsSavedAndExportGroup,
  ResultsTableProps,
} from "./results/types";

export interface ResultsPanelSearchGroup {
  loading: boolean;
  results: JackettSearchResult[];
  activeSearchQuery: string;
  showZeroResults: boolean;
  browseLabel: string | undefined;
}

export interface ResultsPanelIndexersGroup {
  indexers: Indexer[];
  indexerStatuses: Record<string, IndexerSearchStatus>;
  indexerSelection: IndexerSelectionState;
  selectedCategories: number[];
  statusSummary: IndexerStatusSummary | null;
  structuredParams: StructuredSearchParams;
  onRetryFailedIndexers: (failedIds: string[]) => void;
}

export interface ResultsPanelEmptyAndSuggestionsGroup {
  onSuggestionClick: (q: string) => void;
  onBrowseLatest: () => void;
  onSearchAllIndexers: () => void;
  onClearSearch: () => void;
  onClearCategoryAndSearch: () => void;
  onRelaxStructured: (next: StructuredSearchParams) => void;
  onReplayRecentSearch: (entry: RecentSearchEntry) => void;
  onSaveRecentSearch: (entry: RecentSearchEntry) => void;
  savedSearches: SavedSearchRecipe[];
  onApplySavedSearch: (
    state: UrlSearchState,
    recipe?: SavedSearchRecipe
  ) => void;
  onDeleteSavedSearch: (id: string) => void;
}

export interface JackettResultsPanelProps {
  search: ResultsPanelSearchGroup;
  indexers: ResultsPanelIndexersGroup;
  indexerFilter: ResultsIndexerFilterGroup;
  filterSort: ResultsFilterSortGroup;
  qualityAndRules: ResultsQualityAndRulesGroup;
  savedAndExport: ResultsSavedAndExportGroup;
  downloads: ResultsDownloadsGroup;
  onCopy: ResultsTableProps["onCopy"];
  emptyAndSuggestions: ResultsPanelEmptyAndSuggestionsGroup;
}

export const JackettResultsPanel = memo(function JackettResultsPanel({
  search,
  indexers: indexersGroup,
  indexerFilter,
  filterSort,
  qualityAndRules,
  savedAndExport,
  downloads,
  onCopy,
  emptyAndSuggestions,
}: JackettResultsPanelProps) {
  const { loading, results, activeSearchQuery, showZeroResults, browseLabel } =
    search;
  const {
    indexers,
    indexerStatuses,
    indexerSelection,
    selectedCategories,
    statusSummary,
    structuredParams,
    onRetryFailedIndexers,
  } = indexersGroup;
  const { onOpenStudio } = qualityAndRules;

  const handleRestoreHidden = useCallback(
    () => onOpenStudio?.("hidden"),
    [onOpenStudio]
  );

  const qualityAndRulesWithRestore = useMemo(
    () =>
      qualityAndRules.onRestoreHidden
        ? qualityAndRules
        : { ...qualityAndRules, onRestoreHidden: handleRestoreHidden },
    [handleRestoreHidden, qualityAndRules]
  );

  return (
    <>
      {loading && results.length === 0 && (
        <div className="p-2 sm:p-4 animate-fadeIn">
          <SkeletonLoader rows={10} announce={false} />
        </div>
      )}

      {results.length > 0 ? (
        <Suspense
          fallback={
            <div className="p-2 sm:p-4 animate-fadeIn">
              <SkeletonLoader rows={10} announce={false} />
            </div>
          }
        >
          <div className="space-y-4 sm:space-y-5">
            <div className="w-full">
              <IndexerChips
                results={results}
                indexers={indexers}
                selectedIndexerFilters={indexerFilter.selectedIndexerFilters}
                onToggleFilter={
                  indexerFilter.onToggleIndexerFilter ?? (() => {})
                }
                onClearFilters={indexerFilter.onClearIndexerFilters}
                indexerStatuses={indexerStatuses}
                onRetryFailed={onRetryFailedIndexers}
                loading={loading}
              />
            </div>

            <ResultsTable
              results={results}
              searchQuery={activeSearchQuery}
              isStreaming={loading}
              onCopy={onCopy}
              indexerFilter={indexerFilter}
              filterSort={filterSort}
              qualityAndRules={qualityAndRulesWithRestore}
              savedAndExport={savedAndExport}
              downloads={downloads}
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
              selectedIndexerCount={indexerSelection.selectedIndexers.length}
              selectedCategories={selectedCategories}
              failedIndexers={statusSummary?.failed ?? []}
              structuredParams={structuredParams}
              onBroadenQuery={emptyAndSuggestions.onSuggestionClick}
              onSearchAllIndexers={emptyAndSuggestions.onSearchAllIndexers}
              onRetryFailed={onRetryFailedIndexers}
              onClearSearch={emptyAndSuggestions.onClearSearch}
              onClearCategory={emptyAndSuggestions.onClearCategoryAndSearch}
              onRelaxStructured={emptyAndSuggestions.onRelaxStructured}
            />
          </div>
        </Suspense>
      ) : (
        !loading && (
          <Suspense fallback={null}>
            <div className="max-w-4xl mx-auto w-full animate-fadeIn">
              <SearchSuggestions
                onSuggestionClick={emptyAndSuggestions.onSuggestionClick}
                onBrowseLatest={emptyAndSuggestions.onBrowseLatest}
                onReplayRecentSearch={emptyAndSuggestions.onReplayRecentSearch}
                onSaveRecentSearch={emptyAndSuggestions.onSaveRecentSearch}
                savedSearches={emptyAndSuggestions.savedSearches}
                onApplySavedSearch={emptyAndSuggestions.onApplySavedSearch}
                onDeleteSavedSearch={emptyAndSuggestions.onDeleteSavedSearch}
              />
            </div>
          </Suspense>
        )
      )}
    </>
  );
});
