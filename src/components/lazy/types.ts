import type { Dispatch, MutableRefObject, SetStateAction } from "react";

import type { SearchFormHandle } from "@/components/SearchForm";
import type { StudioTab } from "@/components/studio/QualityRulesStudioModal";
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
import type { Indexer, IndexerSelectionState } from "@/types/indexer";
import type {
  JackettSearchResult,
  QualityPresetId,
  SearchMode,
  StructuredFacetFilters,
  StructuredSearchParams,
} from "@/types/search";

import type { DownloadsSubsystemSnapshot } from "./DownloadsSubsystemController";
import type { StudioAndListsSnapshot } from "./StudioAndListsController";

export interface SearchPipelineHandle {
  submitQuery: (query?: string) => void;
  browseLatest: (categoryId?: number) => void;
  clearAllSearch: () => void;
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
  handleClearSearch: () => void;
}

export interface SearchPipelineControllerProps {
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
  results: JackettSearchResult[];
  setResults: Dispatch<SetStateAction<JackettSearchResult[]>>;
  loading: boolean;
  setLoading: Dispatch<SetStateAction<boolean>>;
  error: string | null;
  setError: Dispatch<SetStateAction<string | null>>;
  setInfo: Dispatch<SetStateAction<string | null>>;
  hasSearched: boolean;
  setHasSearched: Dispatch<SetStateAction<boolean>>;
  indexers: Indexer[];
  indexersLoaded: boolean;
  indexerSelection: IndexerSelectionState;
  persistedIndexerSelection: IndexerSelectionState;
  setIndexerSelection: (next: IndexerSelectionState) => void;
  setPersistedIndexerSelection: Dispatch<SetStateAction<IndexerSelectionState>>;
  setUrlIndexerOverride: Dispatch<SetStateAction<IndexerSelectionState | null>>;
  activeSearchQuery: string;
  setActiveSearchQuery: Dispatch<SetStateAction<string>>;
  searchMode: SearchMode;
  setSearchMode: Dispatch<SetStateAction<SearchMode>>;
  selectedCategories: number[];
  setSelectedCategories: Dispatch<SetStateAction<number[]>>;
  selectedIndexerFilters: string[];
  setSelectedIndexerFilters: Dispatch<SetStateAction<string[]>>;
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
  onOpenStudioFallback: (tab?: StudioTab) => void;
  downloadsSnapshot: DownloadsSubsystemSnapshot | null;
  studioSnapshot: StudioAndListsSnapshot | null;
}
