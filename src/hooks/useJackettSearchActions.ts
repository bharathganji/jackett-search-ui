import { type MutableRefObject, useCallback } from "react";

import type { SearchFormHandle } from "@/components/SearchForm";
import { hasActiveStructuredParams } from "@/lib/structuredSearchDisplay";
import type { Indexer, IndexerSelectionState } from "@/types/indexer";
import {
  DEFAULT_FACET_FILTERS,
  DEFAULT_QUALITY_PRESET,
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
  type JackettSearchResult,
  type QualityPresetId,
  type StructuredFacetFilters,
  type StructuredSearchParams,
  hasStructuredMediaId,
  normalizeStructuredSearchParams,
} from "@/types/search";

import type { RecentSearchEntry, RecentSearchMeta } from "./useRecentSearches";
import type { SearchSyncStateSnapshot } from "./useSearchUrlSync";
import {
  DEFAULT_SORT_DIR,
  DEFAULT_SORT_FIELD,
  type SortDirection,
  type SortField,
  type UrlSearchState,
  parseUrlSearchState,
} from "./useUrlSearchState";

interface UseJackettSearchActionsOptions {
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
    }
  ) => void;
  retryFailedIndexers: (
    query: string,
    failedIds: string[],
    options?: {
      categories?: number[];
      structured?: StructuredSearchParams;
      force?: boolean;
    }
  ) => void;
  resetSearch: () => void;
  announcePolite: (msg: string) => void;
  setIndexerSelection: (next: IndexerSelectionState) => void;
  setPersistedIndexerSelection: (next: IndexerSelectionState) => void;
  setUrlIndexerOverride: (next: IndexerSelectionState | null) => void;
  setActiveSearchQuery: (q: string) => void;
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

export function useJackettSearchActions({
  stateRef,
  searchFormRef,
  indexers,
  addToRecentSearches,
  buildUrlState,
  writeUrlState,
  fetchDataJackett,
  retryFailedIndexers,
  resetSearch,
  announcePolite,
  setIndexerSelection,
  setPersistedIndexerSelection,
  setUrlIndexerOverride,
  setActiveSearchQuery,
  setSelectedCategories,
  setSelectedIndexerFilters,
  setFilterInputState,
  setSortFieldState,
  setSortDirectionState,
  setQualityPresetState,
  setStructuredParamsState,
  setFacetFiltersState,
  setHasSearched,
  setResults,
  setError,
  setInfo,
}: UseJackettSearchActionsOptions) {
  const fetchDataJackettWrapper = useCallback(
    (
      queryOverride?: string,
      options?: {
        categoriesOverride?: number[];
        indexerSelectionOverride?: IndexerSelectionState;
        structuredOverride?: StructuredSearchParams | undefined;
        filterInputOverride?: string | undefined;
        facetFiltersOverride?: StructuredFacetFilters | undefined;
      }
    ) => {
      const s = stateRef.current;
      const query =
        typeof queryOverride === "string" ? queryOverride : s.activeSearchQuery;
      const trimmed = query.trim();
      const effectiveStructured = normalizeStructuredSearchParams(
        options?.structuredOverride ?? s.structuredParams
      );
      if (!trimmed && !hasStructuredMediaId(effectiveStructured)) return;

      const effectiveCategories =
        options?.categoriesOverride ?? s.selectedCategories;
      const effectiveSelection =
        options?.indexerSelectionOverride ?? s.indexerSelection;

      const targetIndexers =
        effectiveSelection.searchMode === "selected"
          ? effectiveSelection.selectedIndexers
          : [];

      addToRecentSearches(trimmed, {
        ...(effectiveCategories.length > 0
          ? { categories: effectiveCategories }
          : {}),
        ...(targetIndexers.length > 0 ? { indexers: targetIndexers } : {}),
        ...(hasActiveStructuredParams(effectiveStructured)
          ? { structured: effectiveStructured }
          : {}),
      });
      setActiveSearchQuery(trimmed);
      setStructuredParamsState(effectiveStructured);
      setHasSearched(true);
      setSelectedIndexerFilters([]);

      writeUrlState(
        buildUrlState({
          q: trimmed,
          indexers: targetIndexers,
          categories: effectiveCategories,
          structured: effectiveStructured,
          fi: [],
          ...(options?.filterInputOverride !== undefined
            ? { f: options.filterInputOverride }
            : {}),
          ...(options?.facetFiltersOverride !== undefined
            ? { facets: options.facetFiltersOverride }
            : {}),
        }),
        "push"
      );

      fetchDataJackett(trimmed, {
        categories: effectiveCategories,
        structured: effectiveStructured,
        indexerSelectionOverride: effectiveSelection,
      });
    },
    [
      addToRecentSearches,
      buildUrlState,
      fetchDataJackett,
      setActiveSearchQuery,
      setHasSearched,
      setSelectedIndexerFilters,
      setStructuredParamsState,
      stateRef,
      writeUrlState,
    ]
  );

  const handlePivotMediaSearch = useCallback(
    (params: Partial<StructuredSearchParams>) => {
      const nextStructured = normalizeStructuredSearchParams(params);
      if (!hasStructuredMediaId(nextStructured)) return;
      const allSelection: IndexerSelectionState = {
        selectedIndexers: [],
        searchMode: "all",
      };
      setUrlIndexerOverride(null);
      setSelectedCategories([]);
      setSelectedIndexerFilters([]);
      setFilterInputState("");
      setFacetFiltersState(DEFAULT_FACET_FILTERS);
      searchFormRef.current?.setQuery("");
      fetchDataJackettWrapper("", {
        categoriesOverride: [],
        indexerSelectionOverride: allSelection,
        structuredOverride: nextStructured,
        filterInputOverride: "",
        facetFiltersOverride: DEFAULT_FACET_FILTERS,
      });
    },
    [
      fetchDataJackettWrapper,
      searchFormRef,
      setFacetFiltersState,
      setFilterInputState,
      setSelectedCategories,
      setSelectedIndexerFilters,
      setUrlIndexerOverride,
    ]
  );

  const applySearchState = useCallback(
    (nextState: UrlSearchState) => {
      const trimmedQ = nextState.q.trim();
      const nextStructured = normalizeStructuredSearchParams(
        nextState.structured
      );
      if (!trimmedQ && !hasStructuredMediaId(nextStructured)) return;

      const liveIds =
        indexers.length > 0 ? new Set(indexers.map((idx) => idx.id)) : null;
      const validTargetIndexers = liveIds
        ? nextState.indexers.filter((id) => liveIds.has(id))
        : nextState.indexers;
      const validFi = liveIds
        ? nextState.fi.filter((id) => liveIds.has(id))
        : nextState.fi;

      const nextSelection: IndexerSelectionState =
        validTargetIndexers.length > 0
          ? { selectedIndexers: validTargetIndexers, searchMode: "selected" }
          : { selectedIndexers: [], searchMode: "all" };

      const normalizedFacets: StructuredFacetFilters = {
        ...DEFAULT_FACET_FILTERS,
        ...nextState.facets,
      };
      const nextPreset = nextState.qualityPreset ?? DEFAULT_QUALITY_PRESET;

      setUrlIndexerOverride(null);
      setPersistedIndexerSelection(nextSelection);
      setActiveSearchQuery(trimmedQ);
      searchFormRef.current?.setQuery(trimmedQ);
      setSelectedCategories(nextState.categories);
      setSelectedIndexerFilters(validFi);
      setFilterInputState(nextState.f);
      setSortFieldState(nextState.sort);
      setSortDirectionState(nextState.dir);
      setQualityPresetState(nextPreset);
      setStructuredParamsState(nextStructured);
      setFacetFiltersState(normalizedFacets);
      setHasSearched(true);

      addToRecentSearches(trimmedQ, {
        ...(nextState.categories.length > 0
          ? { categories: nextState.categories }
          : {}),
        ...(validTargetIndexers.length > 0
          ? { indexers: validTargetIndexers }
          : {}),
        ...(hasActiveStructuredParams(nextStructured)
          ? { structured: nextStructured }
          : {}),
      });

      writeUrlState(
        {
          q: trimmedQ,
          indexers: validTargetIndexers,
          categories: nextState.categories,
          fi: validFi,
          f: nextState.f,
          sort: nextState.sort,
          dir: nextState.dir,
          qualityPreset: nextPreset,
          structured: nextStructured,
          facets: normalizedFacets,
        },
        "push"
      );

      fetchDataJackett(trimmedQ, {
        categories: nextState.categories,
        structured: nextStructured,
        indexerSelectionOverride: nextSelection,
      });
    },
    [
      addToRecentSearches,
      fetchDataJackett,
      indexers,
      searchFormRef,
      setActiveSearchQuery,
      setFacetFiltersState,
      setFilterInputState,
      setHasSearched,
      setPersistedIndexerSelection,
      setQualityPresetState,
      setSelectedCategories,
      setSelectedIndexerFilters,
      setSortDirectionState,
      setSortFieldState,
      setStructuredParamsState,
      setUrlIndexerOverride,
      writeUrlState,
    ]
  );

  const notifyInfo = useCallback(
    (message: string) => {
      setInfo(message);
      announcePolite(message);
    },
    [announcePolite, setInfo]
  );

  const handleSearchAllIndexers = useCallback(() => {
    const nextSelection: IndexerSelectionState = {
      ...stateRef.current.indexerSelection,
      searchMode: "all",
    };
    setIndexerSelection(nextSelection);
    if (
      stateRef.current.activeSearchQuery.trim() ||
      hasStructuredMediaId(stateRef.current.structuredParams)
    ) {
      fetchDataJackettWrapper(stateRef.current.activeSearchQuery, {
        indexerSelectionOverride: nextSelection,
      });
    }
  }, [fetchDataJackettWrapper, setIndexerSelection, stateRef]);

  const handleClearSearch = useCallback(() => {
    resetSearch();
    setActiveSearchQuery("");
    searchFormRef.current?.setQuery("");
    setHasSearched(false);
    setResults([]);
    setError(null);
    setInfo(null);
    setUrlIndexerOverride(null);
    setSelectedCategories([]);
    setSelectedIndexerFilters([]);
    setFilterInputState("");
    setSortFieldState(DEFAULT_SORT_FIELD);
    setSortDirectionState(DEFAULT_SORT_DIR);
    setQualityPresetState(DEFAULT_QUALITY_PRESET);
    setStructuredParamsState(DEFAULT_STRUCTURED_SEARCH_PARAMS);
    setFacetFiltersState(DEFAULT_FACET_FILTERS);
    writeUrlState(parseUrlSearchState(""), "push");
    announcePolite("Returned to homepage");
    searchFormRef.current?.focus();
  }, [
    announcePolite,
    resetSearch,
    searchFormRef,
    setActiveSearchQuery,
    setError,
    setFacetFiltersState,
    setFilterInputState,
    setHasSearched,
    setInfo,
    setQualityPresetState,
    setResults,
    setSelectedCategories,
    setSelectedIndexerFilters,
    setSortDirectionState,
    setSortFieldState,
    setStructuredParamsState,
    setUrlIndexerOverride,
    writeUrlState,
  ]);

  const handleRetryFailedIndexers = useCallback(
    (failedIds: string[]) => {
      const s = stateRef.current;
      if (
        (!s.activeSearchQuery.trim() &&
          !hasStructuredMediaId(s.structuredParams)) ||
        failedIds.length === 0
      ) {
        return;
      }
      retryFailedIndexers(s.activeSearchQuery, failedIds, {
        categories: s.selectedCategories,
        structured: s.structuredParams,
        force: true,
      });
    },
    [retryFailedIndexers, stateRef]
  );

  const handleReplayRecentSearch = useCallback(
    (entry: RecentSearchEntry) => {
      const nextStructured = entry.structured
        ? normalizeStructuredSearchParams(entry.structured)
        : DEFAULT_STRUCTURED_SEARCH_PARAMS;
      const trimmedQ = entry.query.trim();
      if (!trimmedQ && !hasStructuredMediaId(nextStructured)) return;

      const liveIds =
        indexers.length > 0 ? new Set(indexers.map((idx) => idx.id)) : null;
      const entryIndexers = entry.indexers ?? [];
      const validIndexers = liveIds
        ? entryIndexers.filter((id) => liveIds.has(id))
        : entryIndexers;
      const nextSelection: IndexerSelectionState =
        validIndexers.length > 0
          ? { selectedIndexers: validIndexers, searchMode: "selected" }
          : { selectedIndexers: [], searchMode: "all" };
      const nextCategories = entry.categories ? [...entry.categories] : [];

      setUrlIndexerOverride(null);
      setPersistedIndexerSelection(nextSelection);
      setSelectedCategories(nextCategories);
      searchFormRef.current?.setQuery(trimmedQ);
      fetchDataJackettWrapper(trimmedQ, {
        categoriesOverride: nextCategories,
        indexerSelectionOverride: nextSelection,
        structuredOverride: nextStructured,
      });
    },
    [
      fetchDataJackettWrapper,
      indexers,
      searchFormRef,
      setPersistedIndexerSelection,
      setSelectedCategories,
      setUrlIndexerOverride,
    ]
  );

  const handleRelaxStructured = useCallback(
    (next: StructuredSearchParams) => {
      const normalized = normalizeStructuredSearchParams(next);
      const q = stateRef.current.activeSearchQuery.trim();
      setStructuredParamsState(normalized);
      if (q || hasStructuredMediaId(normalized)) {
        fetchDataJackettWrapper(q, { structuredOverride: normalized });
      }
    },
    [fetchDataJackettWrapper, setStructuredParamsState, stateRef]
  );

  const handleClearCategoryAndSearch = useCallback(() => {
    setSelectedCategories([]);
    const s = stateRef.current;
    if (
      s.activeSearchQuery.trim() ||
      hasStructuredMediaId(s.structuredParams)
    ) {
      fetchDataJackettWrapper(s.activeSearchQuery, { categoriesOverride: [] });
    }
  }, [fetchDataJackettWrapper, setSelectedCategories, stateRef]);

  return {
    fetchDataJackettWrapper,
    handlePivotMediaSearch,
    applySearchState,
    notifyInfo,
    handleSearchAllIndexers,
    handleClearSearch,
    handleRetryFailedIndexers,
    handleReplayRecentSearch,
    handleRelaxStructured,
    handleClearCategoryAndSearch,
  };
}
