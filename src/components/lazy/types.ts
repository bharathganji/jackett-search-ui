import type { Dispatch, MutableRefObject, SetStateAction } from "react";

import type { SearchFormHandle } from "@/components/SearchForm";
import type { RecentSearchEntry } from "@/hooks/useRecentSearches";
import type {
  SavedSearchMetaInput,
  SavedSearchRecipe,
} from "@/hooks/useSavedSearches";
import type { SearchSyncStateSnapshot } from "@/hooks/useSearchUrlSync";
import type {
  SortDirection,
  SortField,
  UrlSearchState,
} from "@/hooks/useUrlSearchState";
import type { IndexerStatusSummary } from "@/lib/indexerStatusSummary";
import type { ClearSearchOptions } from "@/lib/searchActionHelpers";
import type { Indexer, IndexerSelectionState } from "@/types/indexer";
import type {
  JackettSearchResult,
  QualityPresetId,
  SearchMode,
  StructuredFacetFilters,
  StructuredSearchParams,
} from "@/types/search";

export interface SearchPipelineHandle {
  submitQuery: (query?: string) => void;
  browseLatest: (categoryId?: number) => void;
  clearAllSearch: (options?: ClearSearchOptions) => void;
  suggestionClick: (suggestion: string) => void;
  applySavedSearch: (state: UrlSearchState, recipe?: SavedSearchRecipe) => void;
  replayRecentSearch: (entry: RecentSearchEntry) => void;
  cancelSearch: () => void;
  clearCache: () => void;
  handleCategoriesChange: (categories: number[]) => void;
  handleQualityPresetChange: (preset: QualityPresetId) => void;
  buildUrlState: (overrides?: Partial<UrlSearchState>) => UrlSearchState;
  handleCopy: (type: "magnet" | "source" | "infohash", content: string) => void;
  handleBulkCopyMagnets: (items: JackettSearchResult[]) => void;
  handleExportMagnetsTxt: (
    items: JackettSearchResult[],
    filename?: string
  ) => void;
  handleRetryFailedIndexers: (failedIds: string[]) => void;
  handleClearSearch: (options?: ClearSearchOptions) => void;
}

export interface SearchPipelineLifecycleGroup {
  initialUrlState: UrlSearchState;
  stateRef: MutableRefObject<SearchSyncStateSnapshot>;
  initialMountRanRef: MutableRefObject<boolean>;
  searchFormRef: MutableRefObject<SearchFormHandle | null>;
  actionsRef: MutableRefObject<SearchPipelineHandle | null>;
  onReady: () => void;
  onStatusSummaryChange: (
    summary: IndexerStatusSummary | null,
    browseLabel: string | undefined
  ) => void;
  isIncognito?: boolean | undefined;
}

export interface SearchPipelineSearchStateGroup {
  results: JackettSearchResult[];
  setResults: Dispatch<SetStateAction<JackettSearchResult[]>>;
  loading: boolean;
  setLoading: Dispatch<SetStateAction<boolean>>;
  error: string | null;
  setError: Dispatch<SetStateAction<string | null>>;
  setInfo: Dispatch<SetStateAction<string | null>>;
  hasSearched: boolean;
  setHasSearched: Dispatch<SetStateAction<boolean>>;
  activeSearchQuery: string;
  setActiveSearchQuery: Dispatch<SetStateAction<string>>;
  searchMode: SearchMode;
  setSearchMode: Dispatch<SetStateAction<SearchMode>>;
}

export interface SearchPipelineIndexerStateGroup {
  indexers: Indexer[];
  indexersLoaded: boolean;
  indexerSelection: IndexerSelectionState;
  persistedIndexerSelection: IndexerSelectionState;
  setIndexerSelection: (next: IndexerSelectionState) => void;
  setPersistedIndexerSelection: Dispatch<SetStateAction<IndexerSelectionState>>;
  setUrlIndexerOverride: Dispatch<SetStateAction<IndexerSelectionState | null>>;
  selectedCategories: number[];
  setSelectedCategories: Dispatch<SetStateAction<number[]>>;
  selectedIndexerFilters: string[];
  setSelectedIndexerFilters: Dispatch<SetStateAction<string[]>>;
}

export interface SearchPipelineFilterSortGroup {
  filterInput: string;
  setFilterInputState: Dispatch<SetStateAction<string>>;
  sortField: SortField;
  setSortFieldState: Dispatch<SetStateAction<SortField>>;
  sortDirection: SortDirection;
  setSortDirectionState: Dispatch<SetStateAction<SortDirection>>;
  qualityPreset: QualityPresetId;
  setQualityPresetState: Dispatch<SetStateAction<QualityPresetId>>;
  structuredParams: StructuredSearchParams;
  setStructuredParamsState: Dispatch<SetStateAction<StructuredSearchParams>>;
  facetFilters: StructuredFacetFilters;
  setFacetFiltersState: Dispatch<SetStateAction<StructuredFacetFilters>>;
}

export interface SearchPipelineSavedAndRecentGroup {
  addToRecentSearches: (
    query: string,
    meta?: { categories?: number[]; structured?: StructuredSearchParams }
  ) => void;
  savedSearches: SavedSearchRecipe[];
  saveSearch: (
    name: string,
    state: UrlSearchState,
    meta?: SavedSearchMetaInput
  ) => SavedSearchRecipe | null;
  deleteSavedSearch: (id: string) => void;
  recordSavedSearchRun: (id: string, keys: string[]) => void;
  onSaveRecentSearch: (entry: RecentSearchEntry) => void;
}

export interface SearchPipelineControllerProps {
  lifecycle: SearchPipelineLifecycleGroup;
  searchState: SearchPipelineSearchStateGroup;
  indexerState: SearchPipelineIndexerStateGroup;
  filterSortState: SearchPipelineFilterSortGroup;
  savedAndRecent: SearchPipelineSavedAndRecentGroup;
}
