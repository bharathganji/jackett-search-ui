import type { MutableRefObject } from "react";

import type { SearchFormHandle } from "@/components/SearchForm";
import type { RecentSearchMeta } from "@/hooks/useRecentSearches";
import type {
  SortDirection,
  SortField,
  UrlSearchState,
} from "@/hooks/useUrlSearchState";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import {
  hasStructuredMediaId,
  normalizeStructuredSearchParams,
} from "@/lib/structuredSearch";
import { hasActiveStructuredParams } from "@/lib/structuredSearchDisplay";
import type { Indexer, IndexerSelectionState } from "@/types/indexer";
import type {
  JackettSearchResult,
  QualityPresetId,
  SearchMode,
  StructuredFacetFilters,
  StructuredSearchParams,
} from "@/types/search";

export interface SearchSyncStateSnapshot {
  activeSearchQuery: string;
  searchMode: SearchMode;
  indexerSelection: IndexerSelectionState;
  selectedCategories: number[];
  selectedIndexerFilters: string[];
  filterInput: string;
  sortField: SortField;
  sortDirection: SortDirection;
  qualityPreset: QualityPresetId;
  structuredParams: StructuredSearchParams;
  facetFilters: StructuredFacetFilters;
}

export interface SearchUrlSyncRefs {
  stateRef: MutableRefObject<SearchSyncStateSnapshot>;
  initialMountRanRef: MutableRefObject<boolean>;
  searchFormRef: MutableRefObject<SearchFormHandle | null>;
}

export interface SearchUrlSyncIndexerContext {
  indexers?: Indexer[] | undefined;
  indexersLoaded?: boolean | undefined;
  persistedIndexerSelection: IndexerSelectionState;
}

export interface SearchUrlSyncCallbacks {
  addToRecentSearches: (query: string, meta?: RecentSearchMeta) => void;
  fetchDataJackett: (
    query: string,
    options?: {
      categories?: number[];
      indexerSelectionOverride?: IndexerSelectionState;
      structured?: StructuredSearchParams | undefined;
      mode?: SearchMode | undefined;
    }
  ) => void;
  getSearchGeneration?: (() => number) | undefined;
  resetSearch: () => void;
}

export interface SearchUrlSyncSetters {
  setActiveSearchQuery: (q: string) => void;
  setSearchMode: (mode: SearchMode) => void;
  setSelectedCategories: (cats: number[]) => void;
  setSelectedIndexerFilters: (fi: string[]) => void;
  setFilterInputState: (f: string) => void;
  setSortFieldState: (sort: SortField) => void;
  setSortDirectionState: (dir: SortDirection) => void;
  setQualityPresetState: (preset: QualityPresetId) => void;
  setStructuredParamsState: (structured: StructuredSearchParams) => void;
  setFacetFiltersState: (facets: StructuredFacetFilters) => void;
  setUrlIndexerOverride: (sel: IndexerSelectionState | null) => void;
  setHasSearched: (v: boolean) => void;
  setResults: (results: JackettSearchResult[]) => void;
  setError: (error: string | null) => void;
  setInfo: (info: string | null) => void;
}

export interface PendingOptimisticDispatch {
  requestedIds: string[];
  query: string;
  categories: number[];
  structured: StructuredSearchParams;
  mode: SearchMode;
  shouldRecordRecent: boolean;
  generation: number | undefined;
}

export function buildSyncRecentMeta(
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

export function applyPopStateRestoration(
  restored: UrlSearchState,
  refs: SearchUrlSyncRefs,
  setters: SearchUrlSyncSetters,
  callbacks: Pick<SearchUrlSyncCallbacks, "fetchDataJackett" | "resetSearch">
): void {
  refs.initialMountRanRef.current = true;
  callbacks.resetSearch();
  const restoredStructured = normalizeStructuredSearchParams(
    restored.structured
  );
  const restoredMode: SearchMode =
    restored.mode === "browse" ? "browse" : "search";
  setters.setActiveSearchQuery(restored.q);
  setters.setSearchMode(restoredMode);
  refs.searchFormRef.current?.setQuery(restored.q);
  setters.setSelectedCategories(restored.categories);
  setters.setSelectedIndexerFilters(restored.fi);
  setters.setFilterInputState(restored.f);
  setters.setSortFieldState(restored.sort);
  setters.setSortDirectionState(restored.dir);
  setters.setQualityPresetState(
    restored.qualityPreset ?? DEFAULT_QUALITY_PRESET
  );
  setters.setStructuredParamsState(restoredStructured);
  setters.setFacetFiltersState(restored.facets);

  const hasRestoredSearch = Boolean(
    restored.q.trim() ||
    hasStructuredMediaId(restoredStructured) ||
    restored.mode === "browse"
  );
  const overrideSel: IndexerSelectionState | null =
    restored.indexers.length > 0
      ? { selectedIndexers: restored.indexers, searchMode: "selected" }
      : hasRestoredSearch
        ? { selectedIndexers: [], searchMode: "all" }
        : null;
  setters.setUrlIndexerOverride(overrideSel);

  if (hasRestoredSearch) {
    setters.setHasSearched(true);
    callbacks.fetchDataJackett(restored.q, {
      categories: restored.categories,
      structured: restoredStructured,
      mode: restoredMode,
      indexerSelectionOverride: overrideSel ?? {
        selectedIndexers: [],
        searchMode: "all",
      },
    });
  } else {
    setters.setHasSearched(false);
    setters.setResults([]);
    setters.setError(null);
    setters.setInfo(null);
  }
}

export interface InitialUrlDispatchPlan {
  trimmedQuery: string;
  initialMode: SearchMode;
  initialStructured: StructuredSearchParams;
  effectiveSelection: IndexerSelectionState;
  shouldRecordRecent: boolean;
  isOptimisticSelected: boolean;
}

export function resolveInitialUrlDispatchPlan(
  initialUrlState: UrlSearchState,
  persistedIndexerSelection: IndexerSelectionState,
  indexers: Indexer[],
  indexersLoaded: boolean
): InitialUrlDispatchPlan | null {
  const initialStructured = normalizeStructuredSearchParams(
    initialUrlState.structured
  );
  const isInitialBrowse = initialUrlState.mode === "browse";
  const hasInitialSearch = Boolean(
    initialUrlState.q.trim() ||
    hasStructuredMediaId(initialStructured) ||
    isInitialBrowse
  );
  if (!hasInitialSearch) return null;

  const liveIds =
    indexersLoaded && indexers.length > 0
      ? new Set(indexers.map((idx) => idx.id))
      : null;
  const candidateIds =
    initialUrlState.indexers.length > 0
      ? initialUrlState.indexers
      : persistedIndexerSelection.searchMode === "selected"
        ? persistedIndexerSelection.selectedIndexers
        : [];
  const validIds = liveIds
    ? candidateIds.filter((id) => liveIds.has(id))
    : candidateIds;
  const effectiveSelection: IndexerSelectionState =
    validIds.length > 0
      ? { selectedIndexers: validIds, searchMode: "selected" }
      : { selectedIndexers: [], searchMode: "all" };

  const trimmedQuery = initialUrlState.q.trim();
  const initialMode: SearchMode = isInitialBrowse ? "browse" : "search";
  const shouldRecordRecent = Boolean(
    trimmedQuery || hasStructuredMediaId(initialStructured)
  );
  const isOptimisticSelected =
    !indexersLoaded &&
    effectiveSelection.searchMode === "selected" &&
    effectiveSelection.selectedIndexers.length > 0;

  return {
    trimmedQuery,
    initialMode,
    initialStructured,
    effectiveSelection,
    shouldRecordRecent,
    isOptimisticSelected,
  };
}
