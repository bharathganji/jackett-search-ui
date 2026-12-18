import type { MutableRefObject } from "react";

import type { SearchFormHandle } from "@/components/SearchForm";
import type { RecentSearchMeta } from "@/hooks/useRecentSearches";
import type { SearchSyncStateSnapshot } from "@/hooks/useSearchUrlSync";
import type {
  SortDirection,
  SortField,
  UrlSearchState,
} from "@/hooks/useUrlSearchState";
import { hasActiveStructuredParams } from "@/lib/structuredSearchDisplay";
import type { Indexer, IndexerSelectionState } from "@/types/indexer";
import type {
  JackettSearchResult,
  QualityPresetId,
  SearchMode,
  StructuredFacetFilters,
  StructuredSearchParams,
} from "@/types/search";

export interface UseJackettSearchActionsOptions {
  stateRef: MutableRefObject<SearchSyncStateSnapshot>;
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
