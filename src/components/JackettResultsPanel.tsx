import { Suspense, memo, useCallback } from "react";

import type { RecentSearchEntry } from "@/hooks/useRecentSearches";
import type { ReleaseRules } from "@/hooks/useReleaseRules";
import type {
  SavedSearchMetaInput,
  SavedSearchRecipe,
} from "@/hooks/useSavedSearches";
import type {
  SortDirection,
  SortField,
  UrlSearchState,
} from "@/hooks/useUrlSearchState";
import type { DownloadTorrentItem } from "@/lib/api";
import type {
  DownloadRoutingContext,
  DownloadSendOverride,
} from "@/lib/downloadRouting";
import type { LiveStatusBadge } from "@/lib/downloadStatus";
import type { IndexerStatusSummary } from "@/lib/indexerStatusSummary";
import type { QualityProfile } from "@/lib/qualityProfiles";
import type { Indexer, IndexerSelectionState } from "@/types/indexer";
import type {
  IndexerSearchStatus,
  JackettSearchResult,
  QualityPresetId,
  StructuredFacetFilters,
  StructuredSearchParams,
} from "@/types/search";

import { SkeletonLoader } from "./SkeletonLoader";
import {
  IndexerChips,
  ResultsTable,
  SearchSuggestions,
  ZeroResultsState,
} from "./jackettLazyChunks";
import type { ResultsTableProps } from "./results/types";
import type { StudioTab } from "./studio/QualityRulesStudioModal";

export interface JackettResultsPanelProps {
  loading: boolean;
  results: JackettSearchResult[];
  indexers: Indexer[];
  selectedIndexerFilters: string[];
  onToggleIndexerFilter: (id: string) => void;
  onClearIndexerFilters: () => void;
  indexerStatuses: Record<string, IndexerSearchStatus>;
  onRetryFailedIndexers: (failedIds: string[]) => void;
  activeSearchQuery: string;
  filterInput: string;
  onFilterInputChange: (next: string | ((prev: string) => string)) => void;
  sortField: SortField;
  sortDirection: SortDirection;
  onSortChange: (field: SortField, dir: SortDirection) => void;
  qualityPreset: QualityPresetId;
  onQualityPresetChange: (preset: QualityPresetId) => void;
  qualityProfiles: QualityProfile[];
  customQualityProfiles: QualityProfile[];
  onOpenStudio: (tab?: StudioTab) => void;
  releaseRules: ReleaseRules;
  bypassReleaseRules: boolean;
  onToggleBypassReleaseRules: () => void;
  onBlockReleaseGroup: (group: string) => void;
  facetFilters: StructuredFacetFilters;
  onFacetFiltersChange: (
    next:
      | StructuredFacetFilters
      | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
  ) => void;
  savedKeys: Set<string>;
  onToggleSave: (result: JackettSearchResult) => void;
  onSaveMany: (results: JackettSearchResult[]) => number;
  onCopy: (type: "magnet" | "source" | "infohash", content: string) => void;
  onBulkCopyMagnets: (results: JackettSearchResult[]) => void;
  onExportMagnetsTxt: (results: JackettSearchResult[]) => void;
  onCopySearchLink: () => Promise<boolean>;
  onSaveSearch: (name: string, meta?: SavedSearchMetaInput) => void;
  existingSavedCollections: string[];
  hasSavedSearchBaseline: boolean;
  canMarkSavedSearchSeen?: boolean | undefined;
  unseenKeys?: ReadonlySet<string> | undefined;
  onMarkSavedSearchSeen: () => void;
  onSendToClient?:
    | ((
        result: JackettSearchResult,
        keyOverride?: string,
        sendOverride?: DownloadSendOverride
      ) => void)
    | undefined;
  onBulkSendToClient?: ResultsTableProps["onBulkSendToClient"];
  activeClientName?: string | undefined;
  downloadRouting?: DownloadRoutingContext | undefined;
  sendingKeys: Set<string>;
  sentKeys: Set<string>;
  liveBadgeByHash?: ReadonlyMap<string, LiveStatusBadge> | undefined;
  liveQueueTorrents?: readonly DownloadTorrentItem[] | undefined;
  batchSending: boolean;
  onPivotMediaSearch: (params: StructuredSearchParams) => void;
  hiddenKeys: Set<string>;
  onHideResult: (result: JackettSearchResult) => void;
  onHideMany: (results: JackettSearchResult[]) => void;
  showZeroResults: boolean;
  browseLabel: string | undefined;
  indexerSelection: IndexerSelectionState;
  selectedCategories: number[];
  statusSummary: IndexerStatusSummary | null;
  structuredParams: StructuredSearchParams;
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

export const JackettResultsPanel = memo(function JackettResultsPanel(
  props: JackettResultsPanelProps
) {
  const {
    loading,
    results,
    indexers,
    selectedIndexerFilters,
    onToggleIndexerFilter,
    onClearIndexerFilters,
    indexerStatuses,
    onRetryFailedIndexers,
    activeSearchQuery,
    showZeroResults,
    browseLabel,
    indexerSelection,
    selectedCategories,
    statusSummary,
    structuredParams,
    onSuggestionClick,
    onBrowseLatest,
    onSearchAllIndexers,
    onClearSearch,
    onClearCategoryAndSearch,
    onRelaxStructured,
    onReplayRecentSearch,
    onSaveRecentSearch,
    savedSearches,
    onApplySavedSearch,
    onDeleteSavedSearch,
    onOpenStudio,
  } = props;

  const handleRestoreHidden = useCallback(
    () => onOpenStudio("hidden"),
    [onOpenStudio]
  );

  return (
    <>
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
                onToggleFilter={onToggleIndexerFilter}
                onClearFilters={onClearIndexerFilters}
                indexerStatuses={indexerStatuses}
                onRetryFailed={onRetryFailedIndexers}
                loading={loading}
              />
            </div>

            <ResultsTable
              results={results}
              onCopy={props.onCopy}
              selectedIndexerFilters={selectedIndexerFilters}
              onToggleIndexerFilter={onToggleIndexerFilter}
              searchQuery={activeSearchQuery}
              onClearIndexerFilters={onClearIndexerFilters}
              isStreaming={loading}
              filterInput={props.filterInput}
              onFilterInputChange={props.onFilterInputChange}
              sortField={props.sortField}
              sortDirection={props.sortDirection}
              onSortChange={props.onSortChange}
              qualityPreset={props.qualityPreset}
              onQualityPresetChange={props.onQualityPresetChange}
              qualityProfiles={props.qualityProfiles}
              customQualityProfiles={props.customQualityProfiles}
              onOpenStudio={props.onOpenStudio}
              releaseRules={props.releaseRules}
              bypassReleaseRules={props.bypassReleaseRules}
              onToggleBypassReleaseRules={props.onToggleBypassReleaseRules}
              onBlockReleaseGroup={props.onBlockReleaseGroup}
              facetFilters={props.facetFilters}
              onFacetFiltersChange={props.onFacetFiltersChange}
              savedKeys={props.savedKeys}
              onToggleSave={props.onToggleSave}
              onSaveMany={props.onSaveMany}
              onBulkCopyMagnets={props.onBulkCopyMagnets}
              onExportMagnetsTxt={props.onExportMagnetsTxt}
              onCopySearchLink={props.onCopySearchLink}
              onSaveSearch={props.onSaveSearch}
              existingSavedCollections={props.existingSavedCollections}
              hasSavedSearchBaseline={props.hasSavedSearchBaseline}
              canMarkSavedSearchSeen={props.canMarkSavedSearchSeen}
              unseenKeys={props.unseenKeys}
              onMarkSavedSearchSeen={props.onMarkSavedSearchSeen}
              onSendToClient={props.onSendToClient}
              onBulkSendToClient={props.onBulkSendToClient}
              activeClientName={props.activeClientName}
              downloadRouting={props.downloadRouting}
              sendingKeys={props.sendingKeys}
              sentKeys={props.sentKeys}
              liveBadgeByHash={props.liveBadgeByHash}
              liveQueueTorrents={props.liveQueueTorrents}
              batchSending={props.batchSending}
              onPivotMediaSearch={props.onPivotMediaSearch}
              hiddenKeys={props.hiddenKeys}
              onHideResult={props.onHideResult}
              onHideMany={props.onHideMany}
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
              selectedIndexerCount={indexerSelection.selectedIndexers.length}
              selectedCategories={selectedCategories}
              failedIndexers={statusSummary?.failed ?? []}
              structuredParams={structuredParams}
              onBroadenQuery={onSuggestionClick}
              onSearchAllIndexers={onSearchAllIndexers}
              onRetryFailed={onRetryFailedIndexers}
              onClearSearch={onClearSearch}
              onClearCategory={onClearCategoryAndSearch}
              onRelaxStructured={onRelaxStructured}
            />
          </div>
        </Suspense>
      ) : (
        !loading && (
          <Suspense fallback={null}>
            <div className="max-w-4xl mx-auto w-full animate-fadeIn">
              <SearchSuggestions
                onSuggestionClick={onSuggestionClick}
                onBrowseLatest={onBrowseLatest}
                onReplayRecentSearch={onReplayRecentSearch}
                onSaveRecentSearch={onSaveRecentSearch}
                savedSearches={savedSearches}
                onApplySavedSearch={onApplySavedSearch}
                onDeleteSavedSearch={onDeleteSavedSearch}
              />
            </div>
          </Suspense>
        )
      )}
    </>
  );
});
