import { useCallback } from "react";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import {
  type FetchDataJackettWrapperOptions,
  type UseJackettSearchActionsOptions,
  buildAppliedUrlState,
  buildRecentSearchMeta,
  resolveValidIndexerSelection,
} from "@/lib/searchActionHelpers";
import {
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
  hasStructuredMediaId,
  normalizeStructuredSearchParams,
} from "@/lib/structuredSearch";
import type { IndexerSelectionState } from "@/types/indexer";
import type {
  SearchMode,
  StructuredFacetFilters,
  StructuredSearchParams,
} from "@/types/search";

import { useJackettSearchSecondaryActions } from "./useJackettSearchSecondaryActions";
import type { UrlSearchState } from "./useUrlSearchState";

export function useJackettSearchActions({
  stateRef,
  initialMountRanRef,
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
    (queryOverride?: string, options?: FetchDataJackettWrapperOptions) => {
      initialMountRanRef.current = true;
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
      initialMountRanRef,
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
      setUrlIndexerOverride(allSelection);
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

      initialMountRanRef.current = true;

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
        buildAppliedUrlState(nextState, {
          q: trimmedQ,
          mode: nextMode,
          indexers: validTargetIndexers,
          fi: validFi,
          qualityPreset: nextPreset,
          structured: nextStructured,
          facets: normalizedFacets,
        }),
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
      initialMountRanRef,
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

  const secondaryActions = useJackettSearchSecondaryActions({
    stateRef,
    initialMountRanRef,
    searchFormRef,
    indexers,
    writeUrlState,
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
    fetchDataJackettWrapper,
  });

  return {
    fetchDataJackettWrapper,
    handleBrowseLatest,
    handlePivotMediaSearch,
    applySearchState,
    ...secondaryActions,
  };
}
