import type { MutableRefObject } from "react";

import type { SearchFormHandle } from "@/components/SearchForm";
import type { SearchPipelineHandle } from "@/components/lazy/SearchPipelineController";
import type {
  RecentSearchEntry,
  RecentSearchMeta,
} from "@/hooks/useRecentSearches";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import type { SearchSyncStateSnapshot } from "@/hooks/useSearchUrlSync";
import type {
  SortDirection,
  SortField,
  UrlSearchState,
} from "@/hooks/useUrlSearchState";
import { hasActiveStructuredParams } from "@/lib/recentSearchHelpers";
import type { Indexer, IndexerSelectionState } from "@/types/indexer";
import type {
  JackettSearchResult,
  QualityPresetId,
  SearchMode,
  StructuredFacetFilters,
  StructuredSearchParams,
} from "@/types/search";

export interface FetchDataJackettWrapperOptions {
  categoriesOverride?: number[];
  indexerSelectionOverride?: IndexerSelectionState;
  structuredOverride?: StructuredSearchParams | undefined;
  filterInputOverride?: string | undefined;
  facetFiltersOverride?: StructuredFacetFilters | undefined;
  modeOverride?: SearchMode | undefined;
  sortOverride?: SortField | undefined;
  dirOverride?: SortDirection | undefined;
}

export interface UseJackettSearchActionsOptions {
  stateRef: MutableRefObject<SearchSyncStateSnapshot>;
  initialMountRanRef: MutableRefObject<boolean>;
  searchFormRef: MutableRefObject<SearchFormHandle | null>;
  indexers: Indexer[];
  addToRecentSearches: (query: string, meta?: RecentSearchMeta) => void;
  buildUrlState: (overrides?: Partial<UrlSearchState>) => UrlSearchState;
  writeUrlState: (state: UrlSearchState, mode: "push" | "replace") => void;
  fetchDataJackett: (
    query: string,
    options?: {
      categories?: number[];
      structured?: StructuredSearchParams;
      indexerSelectionOverride?: IndexerSelectionState;
      mode?: SearchMode;
    }
  ) => void;
  retryFailedIndexers: (
    query: string,
    failedIds: string[],
    options?: {
      categories?: number[];
      structured?: StructuredSearchParams;
      force?: boolean;
      mode?: SearchMode;
    }
  ) => void;
  resetSearch: () => void;
  announcePolite: (msg: string) => void;
  setIndexerSelection: (next: IndexerSelectionState) => void;
  setPersistedIndexerSelection: (next: IndexerSelectionState) => void;
  setUrlIndexerOverride: (next: IndexerSelectionState | null) => void;
  setActiveSearchQuery: (q: string) => void;
  setSearchMode: (mode: SearchMode) => void;
  setSelectedCategories: (cats: number[]) => void;
  setSelectedIndexerFilters: (ids: string[]) => void;
  setFilterInputState: (f: string) => void;
  setSortFieldState: (field: SortField) => void;
  setSortDirectionState: (dir: SortDirection) => void;
  setQualityPresetState: (preset: QualityPresetId) => void;
  setStructuredParamsState: (params: StructuredSearchParams) => void;
  setFacetFiltersState: (facets: StructuredFacetFilters) => void;
  setHasSearched: (v: boolean) => void;
  setResults: (results: JackettSearchResult[]) => void;
  setError: (err: string | null) => void;
  setInfo: (info: string | null) => void;
}

export interface ClearSearchOptions {
  silent?: boolean | undefined;
  urlMode?: "push" | "replace" | undefined;
  focusSearch?: boolean | undefined;
}

export function shouldFocusSearchOnKeyDown(event: KeyboardEvent): boolean {
  if (event.isComposing) return false;
  const target = event.target;
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  ) {
    return false;
  }
  return (
    (event.ctrlKey || event.metaKey) &&
    !event.altKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === "k"
  );
}

export function shouldToggleIncognitoOnKeyDown(event: KeyboardEvent): boolean {
  if (event.isComposing) return false;
  const target = event.target;
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  ) {
    return false;
  }
  return (
    event.altKey &&
    event.shiftKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    (event.key.toLowerCase() === "i" || event.code === "KeyI")
  );
}

export function buildRecentSearchMeta(
  categories: number[],
  targetIndexers: string[],
  structured: StructuredSearchParams
): RecentSearchMeta {
  return {
    ...(categories.length > 0 ? { categories } : {}),
    ...(targetIndexers.length > 0 ? { indexers: targetIndexers } : {}),
    ...(hasActiveStructuredParams(structured) ? { structured } : {}),
  };
}

export function resolveValidIndexerSelection(
  indexers: Indexer[],
  requestedIndexers: string[],
  requestedFi: string[]
): {
  validTargetIndexers: string[];
  validFi: string[];
  nextSelection: IndexerSelectionState;
} {
  const liveIds =
    indexers.length > 0 ? new Set(indexers.map((idx) => idx.id)) : null;
  const validTargetIndexers = liveIds
    ? requestedIndexers.filter((id) => liveIds.has(id))
    : requestedIndexers;
  const validFi = liveIds
    ? requestedFi.filter((id) => liveIds.has(id))
    : requestedFi;
  const nextSelection: IndexerSelectionState =
    validTargetIndexers.length > 0
      ? { selectedIndexers: validTargetIndexers, searchMode: "selected" }
      : { selectedIndexers: [], searchMode: "all" };
  return { validTargetIndexers, validFi, nextSelection };
}

export type SavedTorrentSortMode = "newest" | "seeders" | "size" | "title";

export function filterAndSortSavedTorrents<
  T extends {
    Title: string;
    IndexerId: string;
    Seeders: number | string;
    Size: number | string;
    savedAt: string;
    collection?: string | undefined;
    tags?: string[] | undefined;
  },
>(
  items: T[],
  searchText: string,
  selectedCollection: string | null,
  sortMode: SavedTorrentSortMode,
  parseSizeBytes: (size: number | string) => number
): T[] {
  const q = searchText.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (selectedCollection && item.collection !== selectedCollection) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      item.Title,
      item.IndexerId,
      item.collection ?? "",
      ...(item.tags ?? []),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  return [...filtered].sort((a, b) => {
    if (sortMode === "seeders")
      return (Number(b.Seeders) || 0) - (Number(a.Seeders) || 0);
    if (sortMode === "size")
      return parseSizeBytes(b.Size) - parseSizeBytes(a.Size);
    if (sortMode === "title") return a.Title.localeCompare(b.Title);
    return Date.parse(b.savedAt) - Date.parse(a.savedAt);
  });
}

export function buildAppliedUrlState(
  nextState: UrlSearchState,
  overrides: {
    q: string;
    mode: SearchMode;
    indexers: string[];
    fi: string[];
    qualityPreset: QualityPresetId;
    structured: StructuredSearchParams;
    facets: StructuredFacetFilters;
  }
): UrlSearchState {
  return {
    ...nextState,
    q: overrides.q,
    ...(overrides.mode === "browse" ? { mode: "browse" as const } : {}),
    indexers: overrides.indexers,
    fi: overrides.fi,
    qualityPreset: overrides.qualityPreset,
    structured: overrides.structured,
    facets: overrides.facets,
  };
}

export function toggleTorznabCategoryId(
  selected: number[],
  catId: number,
  maxCategories: number
): number[] | null {
  if (selected.includes(catId)) {
    return selected.filter((id) => id !== catId);
  }
  if (selected.length < maxCategories) {
    return [...selected, catId];
  }
  return null;
}

export type PendingSearchAction =
  | { type: "submit"; query?: string | undefined }
  | { type: "browse"; categoryId?: number | undefined }
  | { type: "suggestion"; suggestion: string }
  | {
      type: "applySaved";
      state: UrlSearchState;
      recipe?: SavedSearchRecipe | undefined;
    }
  | { type: "replayRecent"; entry: RecentSearchEntry }
  | { type: "clear" };

export function dispatchPipelineAction(
  handle: SearchPipelineHandle,
  action: PendingSearchAction
): void {
  if (action.type === "submit") handle.submitQuery(action.query);
  else if (action.type === "browse") handle.browseLatest(action.categoryId);
  else if (action.type === "suggestion")
    handle.suggestionClick(action.suggestion);
  else if (action.type === "applySaved")
    handle.applySavedSearch(action.state, action.recipe);
  else if (action.type === "replayRecent")
    handle.replayRecentSearch(action.entry);
  else handle.clearAllSearch();
}

export function buildUrlStateFromSnapshot(
  cur: SearchSyncStateSnapshot,
  overrides?: Partial<UrlSearchState>
): UrlSearchState {
  const targetIndexers =
    cur.indexerSelection.searchMode === "selected"
      ? cur.indexerSelection.selectedIndexers
      : [];
  const rawMode =
    overrides && "mode" in overrides ? overrides.mode : cur.searchMode;
  return {
    q: overrides?.q ?? cur.activeSearchQuery,
    mode: rawMode === "browse" ? "browse" : undefined,
    indexers: overrides?.indexers ?? targetIndexers,
    categories: overrides?.categories ?? cur.selectedCategories,
    fi: overrides?.fi ?? cur.selectedIndexerFilters,
    f: overrides?.f ?? cur.filterInput,
    sort: overrides?.sort ?? cur.sortField,
    dir: overrides?.dir ?? cur.sortDirection,
    qualityPreset: overrides?.qualityPreset ?? cur.qualityPreset,
    structured: overrides?.structured ?? cur.structuredParams,
    facets: overrides?.facets ?? cur.facetFilters,
  };
}
