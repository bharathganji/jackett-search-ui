import { useCallback } from "react";

import {
  type UseJackettSearchActionsOptions,
  buildRecentSearchMeta,
  resolveValidIndexerSelection,
} from "@/lib/searchActionHelpers";
import type { IndexerSelectionState } from "@/types/indexer";
import {
  DEFAULT_FACET_FILTERS,
  DEFAULT_QUALITY_PRESET,
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
  type SearchMode,
  type StructuredFacetFilters,
  type StructuredSearchParams,
  hasStructuredMediaId,
  normalizeStructuredSearchParams,
} from "@/types/search";

import type { RecentSearchEntry } from "./useRecentSearches";
import {
  DEFAULT_SORT_DIR,
  DEFAULT_SORT_FIELD,
  type SortDirection,
  type SortField,
  type UrlSearchState,
  parseUrlSearchState,
} from "./useUrlSearchState";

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
  setSearchMode,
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
        modeOverride?: SearchMode | undefined;
        sortOverride?: SortField | undefined;
        dirOverride?: SortDirection | undefined;
      }
    ) => {
      const s = stateRef.current;
      const query =
        typeof queryOverride === "string" ? queryOverride : s.activeSearchQuery;
      const trimmed = query.trim();
      const effectiveStructured = normalizeStructuredSearchParams(
        options?.structuredOverride ?? s.structuredParams
      );
      const effectiveMode: SearchMode =
        options?.modeOverride ??
        (trimmed || hasStructuredMediaId(effectiveStructured)
          ? "search"
          : "browse");
      const effectiveCategories =
        options?.categoriesOverride ?? s.selectedCategories;
      const effectiveSelection =
        options?.indexerSelectionOverride ?? s.indexerSelection;
      const targetIndexers =
        effectiveSelection.searchMode === "selected"
          ? effectiveSelection.selectedIndexers
          : [];

      if (effectiveMode !== "browse") {
        addToRecentSearches(
          trimmed,
          buildRecentSearchMeta(
            effectiveCategories,
            targetIndexers,
            effectiveStructured
          )
        );
      }
      setActiveSearchQuery(trimmed);
      setSearchMode(effectiveMode);
      setStructuredParamsState(effectiveStructured);
      setHasSearched(true);
      setSelectedIndexerFilters([]);

      writeUrlState(
        buildUrlState({
          q: trimmed,
          mode: effectiveMode === "browse" ? "browse" : undefined,
          indexers: targetIndexers,
          categories: effectiveCategories,
          structured: effectiveStructured,
          fi: [],
          ...(options?.sortOverride ? { sort: options.sortOverride } : {}),
          ...(options?.dirOverride ? { dir: options.dirOverride } : {}),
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
        mode: effectiveMode,
      });
    },
    [
      addToRecentSearches,
      buildUrlState,
      fetchDataJackett,
      setActiveSearchQuery,
      setHasSearched,
      setSearchMode,
      setSelectedIndexerFilters,
      setStructuredParamsState,
      stateRef,
      writeUrlState,
    ]
  );

  const handleBrowseLatest = useCallback(
    (categoryId?: number) => {
      const nextCategories =
        typeof categoryId === "number"
          ? [categoryId]
          : stateRef.current.selectedCategories;
      setSelectedCategories(nextCategories);
      setSortFieldState("PublishDate");
      setSortDirectionState("desc");
      setStructuredParamsState(DEFAULT_STRUCTURED_SEARCH_PARAMS);
      searchFormRef.current?.setQuery("");
      fetchDataJackettWrapper("", {
        categoriesOverride: nextCategories,
        structuredOverride: DEFAULT_STRUCTURED_SEARCH_PARAMS,
        modeOverride: "browse",
        sortOverride: "PublishDate",
        dirOverride: "desc",
      });
    },
    [
      fetchDataJackettWrapper,
      searchFormRef,
      setSelectedCategories,
      setSortDirectionState,
      setSortFieldState,
      setStructuredParamsState,
      stateRef,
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
      const nextMode: SearchMode =
        nextState.mode === "browse" ? "browse" : "search";
      const hasSearchTarget =
        nextMode === "browse" ||
        Boolean(trimmedQ) ||
        hasStructuredMediaId(nextStructured);
      if (!hasSearchTarget) return;

      const { validTargetIndexers, validFi, nextSelection } =
        resolveValidIndexerSelection(
          indexers,
          nextState.indexers,
          nextState.fi
        );

      const normalizedFacets: StructuredFacetFilters = {
        ...DEFAULT_FACET_FILTERS,
        ...nextState.facets,
      };
      const nextPreset = nextState.qualityPreset ?? DEFAULT_QUALITY_PRESET;

      setUrlIndexerOverride(null);
      setPersistedIndexerSelection(nextSelection);
      setActiveSearchQuery(trimmedQ);
      setSearchMode(nextMode);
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

      if (nextMode !== "browse") {
        addToRecentSearches(
          trimmedQ,
          buildRecentSearchMeta(
            nextState.categories,
            validTargetIndexers,
            nextStructured
          )
        );
      }

      writeUrlState(
        {
          q: trimmedQ,
          ...(nextMode === "browse" ? { mode: "browse" as const } : {}),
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
        mode: nextMode,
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
      setSearchMode,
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
      stateRef.current.searchMode === "browse" ||
      stateRef.current.activeSearchQuery.trim() ||
      hasStructuredMediaId(stateRef.current.structuredParams)
    ) {
      fetchDataJackettWrapper(stateRef.current.activeSearchQuery, {
        indexerSelectionOverride: nextSelection,
        modeOverride: stateRef.current.searchMode,
      });
    }
  }, [fetchDataJackettWrapper, setIndexerSelection, stateRef]);

  const handleClearSearch = useCallback(() => {
    resetSearch();
    setActiveSearchQuery("");
    setSearchMode("search");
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
    setSearchMode,
    setSelectedCategories,
    setSelectedIndexerFilters,
    setSortDirectionState,
    setSortFieldState,
    setStructuredParamsState,
    setUrlIndexerOverride,
    writeUrlState,
  ]);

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
      s.searchMode === "browse" ||
      s.activeSearchQuery.trim() ||
      hasStructuredMediaId(s.structuredParams)
    ) {
      fetchDataJackettWrapper(s.activeSearchQuery, {
        categoriesOverride: [],
        modeOverride: s.searchMode,
      });
    }
  }, [fetchDataJackettWrapper, setSelectedCategories, stateRef]);

  const handleRetryFailedIndexers = useCallback(
    (failedIds: string[]) => {
      const s = stateRef.current;
      const canRetry =
        s.searchMode === "browse" ||
        Boolean(s.activeSearchQuery.trim()) ||
        hasStructuredMediaId(s.structuredParams);
      if (!canRetry || failedIds.length === 0) return;
      retryFailedIndexers(s.activeSearchQuery, failedIds, {
        categories: s.selectedCategories,
        structured: s.structuredParams,
        force: true,
        mode: s.searchMode,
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
      const { nextSelection } = resolveValidIndexerSelection(
        indexers,
        entry.indexers ?? [],
        []
      );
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

  return {
    fetchDataJackettWrapper,
    handleBrowseLatest,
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
