import { useMemo } from "react";

import type { JackettResultsPanelProps } from "@/components/JackettResultsPanel";
import type {
  DownloadClientsSlice,
  useDownloadQueueMembership,
} from "@/contexts/DownloadsContext";
import type {
  useStudioActions,
  useStudioSnapshot,
} from "@/contexts/StudioContext";
import type { RecentSearchEntry } from "@/hooks/useRecentSearches";
import type {
  SavedSearchMetaInput,
  SavedSearchRecipe,
} from "@/hooks/useSavedSearches";
import type {
  SortDirection,
  SortField,
  UrlSearchState,
} from "@/hooks/useUrlSearchState";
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

const EMPTY_SET = new Set<string>();
const EMPTY_QUALITY_PROFILES: QualityProfile[] = [];
const EMPTY_RELEASE_RULES = { blockedGroups: [], blockedKeywords: [] };
const NOOP = () => {};
const NOOP_ZERO = () => 0;

export interface UseResultsPanelPropsOptions {
  loading: boolean;
  results: JackettSearchResult[];
  activeSearchQuery: string;
  showZeroResults: boolean;
  browseLabel: string | undefined;
  indexers: Indexer[];
  indexerStatuses: Record<string, IndexerSearchStatus>;
  indexerSelection: IndexerSelectionState;
  selectedCategories: number[];
  statusSummary: IndexerStatusSummary | null;
  structuredParams: StructuredSearchParams;
  handleRetryFailedIndexers: (failedIds: string[]) => void;
  selectedIndexerFilters: string[];
  handleIndexerFilterToggle: (id: string) => void;
  handleClearIndexerFilters: () => void;
  filterInput: string;
  setFilterInput: (next: string | ((prev: string) => string)) => void;
  sortField: SortField;
  sortDirection: SortDirection;
  handleSortChange: (field: SortField, dir: SortDirection) => void;
  facetFilters: StructuredFacetFilters;
  setFacetFilters: (
    next:
      | StructuredFacetFilters
      | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
  ) => void;
  handlePivotMediaSearch: (params: StructuredSearchParams) => void;
  qualityPreset: QualityPresetId;
  handleQualityPresetChange: (preset: QualityPresetId) => void;
  studioSnapshot: ReturnType<typeof useStudioSnapshot>;
  studioActions: ReturnType<typeof useStudioActions>;
  clientsSlice: DownloadClientsSlice | null;
  liveQueueTorrents: ReturnType<typeof useDownloadQueueMembership>;
  handleCopy: (type: "magnet" | "source" | "infohash", content: string) => void;
  handleBulkCopyMagnets: (results: JackettSearchResult[]) => void;
  handleExportMagnetsTxt: (results: JackettSearchResult[]) => void;
  handleCopySearchLink: () => Promise<boolean>;
  handleSaveSearch: (name: string, meta?: SavedSearchMetaInput) => void;
  watchlist: {
    existingSavedCollections: string[];
    hasSavedSearchBaseline: boolean;
    canMarkSavedSearchSeen: boolean;
    unseenKeys: ReadonlySet<string> | undefined;
    handleMarkSavedSearchSeen: () => void;
  };
  suggestionClick: (q: string) => void;
  browseLatest: () => void;
  handleSearchAllIndexers: () => void;
  handleClearSearch: () => void;
  handleClearCategoryAndSearch: () => void;
  handleRelaxStructured: (next: StructuredSearchParams) => void;
  replayRecentSearch: (entry: RecentSearchEntry) => void;
  onSaveRecentSearch: (entry: RecentSearchEntry) => void;
  savedSearches: SavedSearchRecipe[];
  applySavedSearch: (state: UrlSearchState, recipe?: SavedSearchRecipe) => void;
  deleteSavedSearch: (id: string) => void;
}

export function useResultsPanelProps(
  opts: UseResultsPanelPropsOptions
): JackettResultsPanelProps {
  const {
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
  } = opts;

  const downloadClientsState = clientsSlice?.downloadClientsState;
  const sendSingle = downloadClientsState?.hasRemoteClient
    ? downloadClientsState.sendSingle
    : undefined;
  const sendBatch = downloadClientsState?.hasRemoteClient
    ? downloadClientsState.sendBatch
    : undefined;

  const search = useMemo(
    () => ({
      loading,
      results,
      activeSearchQuery,
      showZeroResults,
      browseLabel,
    }),
    [activeSearchQuery, browseLabel, loading, results, showZeroResults]
  );

  const indexersGroup = useMemo(
    () => ({
      indexers,
      indexerStatuses,
      indexerSelection,
      selectedCategories,
      statusSummary,
      structuredParams,
      onRetryFailedIndexers: handleRetryFailedIndexers,
    }),
    [
      handleRetryFailedIndexers,
      indexerSelection,
      indexerStatuses,
      indexers,
      selectedCategories,
      statusSummary,
      structuredParams,
    ]
  );

  const indexerFilter = useMemo(
    () => ({
      selectedIndexerFilters,
      onToggleIndexerFilter: handleIndexerFilterToggle,
      onClearIndexerFilters: handleClearIndexerFilters,
    }),
    [
      handleClearIndexerFilters,
      handleIndexerFilterToggle,
      selectedIndexerFilters,
    ]
  );

  const filterSort = useMemo(
    () => ({
      filterInput,
      onFilterInputChange: setFilterInput,
      sortField,
      sortDirection,
      onSortChange: handleSortChange,
      facetFilters,
      onFacetFiltersChange: setFacetFilters,
      onPivotMediaSearch: handlePivotMediaSearch,
    }),
    [
      facetFilters,
      filterInput,
      handlePivotMediaSearch,
      handleSortChange,
      setFacetFilters,
      setFilterInput,
      sortDirection,
      sortField,
    ]
  );

  const qualityProfiles =
    studioSnapshot?.studio.qualityProfilesState.allProfiles ??
    EMPTY_QUALITY_PROFILES;
  const customQualityProfiles =
    studioSnapshot?.studio.qualityProfilesState.customProfiles ??
    EMPTY_QUALITY_PROFILES;
  const onOpenStudio =
    studioSnapshot?.studio.openStudio ??
    studioActions?.requestOpenStudio ??
    NOOP;
  const releaseRules =
    studioSnapshot?.studio.releaseRulesState.rules ?? EMPTY_RELEASE_RULES;
  const bypassReleaseRules =
    studioSnapshot?.studio.releaseRulesState.bypassRules ?? false;
  const onToggleBypassReleaseRules =
    studioSnapshot?.studio.releaseRulesState.toggleBypassRules ?? NOOP;
  const onBlockReleaseGroup =
    studioSnapshot?.studio.handleBlockReleaseGroup ?? NOOP;
  const hiddenKeys =
    studioSnapshot?.hiddenReleasesState.hiddenKeys ?? EMPTY_SET;
  const onHideResult = studioSnapshot?.handleHideResult ?? NOOP;
  const onHideMany = studioSnapshot?.handleHideMany ?? NOOP;

  const qualityAndRules = useMemo(
    () => ({
      qualityPreset,
      onQualityPresetChange: handleQualityPresetChange,
      qualityProfiles,
      customQualityProfiles,
      onOpenStudio,
      releaseRules,
      bypassReleaseRules,
      onToggleBypassReleaseRules,
      onBlockReleaseGroup,
      hiddenKeys,
      onHideResult,
      onHideMany,
    }),
    [
      bypassReleaseRules,
      customQualityProfiles,
      handleQualityPresetChange,
      hiddenKeys,
      onBlockReleaseGroup,
      onHideMany,
      onHideResult,
      onOpenStudio,
      onToggleBypassReleaseRules,
      qualityPreset,
      qualityProfiles,
      releaseRules,
    ]
  );

  const savedKeys = studioSnapshot?.savedTorrentsState.savedKeys ?? EMPTY_SET;
  const onToggleSave = studioSnapshot?.savedTorrentsState.toggleSave ?? NOOP;
  const onSaveMany = studioSnapshot?.savedTorrentsState.saveMany ?? NOOP_ZERO;

  const savedAndExport = useMemo(
    () => ({
      savedKeys,
      onToggleSave,
      onSaveMany,
      onBulkCopyMagnets: handleBulkCopyMagnets,
      onExportMagnetsTxt: handleExportMagnetsTxt,
      onCopySearchLink: handleCopySearchLink,
      onSaveSearch: handleSaveSearch,
      existingSavedCollections: watchlist.existingSavedCollections,
      hasSavedSearchBaseline: watchlist.hasSavedSearchBaseline,
      canMarkSavedSearchSeen: watchlist.canMarkSavedSearchSeen,
      unseenKeys: watchlist.unseenKeys,
      onMarkSavedSearchSeen: watchlist.handleMarkSavedSearchSeen,
    }),
    [
      handleBulkCopyMagnets,
      handleCopySearchLink,
      handleExportMagnetsTxt,
      handleSaveSearch,
      onSaveMany,
      onToggleSave,
      savedKeys,
      watchlist.canMarkSavedSearchSeen,
      watchlist.existingSavedCollections,
      watchlist.handleMarkSavedSearchSeen,
      watchlist.hasSavedSearchBaseline,
      watchlist.unseenKeys,
    ]
  );

  const activeClientName = downloadClientsState?.activeClient?.name;
  const downloadRouting = clientsSlice?.downloadRouting;
  const sendingKeys = downloadClientsState?.sendingKeys ?? EMPTY_SET;
  const sentKeys = downloadClientsState?.sentKeys ?? EMPTY_SET;
  const batchSending = downloadClientsState?.batchSending ?? false;

  const downloads = useMemo(
    () => ({
      onSendToClient: sendSingle,
      onBulkSendToClient: sendBatch,
      activeClientName,
      downloadRouting,
      sendingKeys,
      sentKeys,
      liveQueueTorrents,
      batchSending,
    }),
    [
      activeClientName,
      batchSending,
      downloadRouting,
      liveQueueTorrents,
      sendBatch,
      sendSingle,
      sendingKeys,
      sentKeys,
    ]
  );

  const emptyAndSuggestions = useMemo(
    () => ({
      onSuggestionClick: suggestionClick,
      onBrowseLatest: browseLatest,
      onSearchAllIndexers: handleSearchAllIndexers,
      onClearSearch: handleClearSearch,
      onClearCategoryAndSearch: handleClearCategoryAndSearch,
      onRelaxStructured: handleRelaxStructured,
      onReplayRecentSearch: replayRecentSearch,
      onSaveRecentSearch,
      savedSearches,
      onApplySavedSearch: applySavedSearch,
      onDeleteSavedSearch: deleteSavedSearch,
    }),
    [
      applySavedSearch,
      browseLatest,
      deleteSavedSearch,
      handleClearCategoryAndSearch,
      handleClearSearch,
      handleRelaxStructured,
      handleSearchAllIndexers,
      onSaveRecentSearch,
      replayRecentSearch,
      savedSearches,
      suggestionClick,
    ]
  );

  return {
    search,
    indexers: indexersGroup,
    indexerFilter,
    filterSort,
    qualityAndRules,
    savedAndExport,
    downloads,
    onCopy: handleCopy,
    emptyAndSuggestions,
  };
}
