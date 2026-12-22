import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";

import { useJackettSearchActions } from "./useJackettSearchActions";
import type { SearchSyncStateSnapshot } from "./useSearchUrlSync";

describe("useJackettSearchActions", () => {
  it("passes reset filterInputOverride and facetFiltersOverride during handlePivotMediaSearch", () => {
    const stateRef: { current: SearchSyncStateSnapshot } = {
      current: {
        activeSearchQuery: "old query",
        searchMode: "search",
        indexerSelection: { searchMode: "all", selectedIndexers: [] },
        selectedCategories: [2000],
        selectedIndexerFilters: ["1337x"],
        filterInput: "stale filter",
        sortField: "Seeders",
        sortDirection: "desc",
        qualityPreset: DEFAULT_QUALITY_PRESET,
        structuredParams: DEFAULT_STRUCTURED_SEARCH_PARAMS,
        facetFilters: {
          ...DEFAULT_FACET_FILTERS,
          qualities: ["2160p"],
          freeleechOnly: true,
        },
      },
    };

    const buildUrlState = vi.fn((overrides) => ({
      q: overrides?.q ?? "",
      indexers: [],
      categories: overrides?.categories ?? [],
      fi: overrides?.fi ?? [],
      f: overrides?.f ?? stateRef.current.filterInput,
      sort: "Seeders" as const,
      dir: "desc" as const,
      facets: overrides?.facets ?? stateRef.current.facetFilters,
      structured: overrides?.structured,
    }));
    const writeUrlState = vi.fn();
    const fetchDataJackett = vi.fn();
    const setFilterInputState = vi.fn();
    const setFacetFiltersState = vi.fn();
    const initialMountRanRef = { current: false };

    const { result } = renderHook(() =>
      useJackettSearchActions({
        stateRef,
        initialMountRanRef,
        searchFormRef: { current: null },
        indexers: [],
        addToRecentSearches: vi.fn(),
        buildUrlState,
        writeUrlState,
        fetchDataJackett,
        retryFailedIndexers: vi.fn(),
        resetSearch: vi.fn(),
        announcePolite: vi.fn(),
        setIndexerSelection: vi.fn(),
        setPersistedIndexerSelection: vi.fn(),
        setUrlIndexerOverride: vi.fn(),
        setActiveSearchQuery: vi.fn(),
        setSearchMode: vi.fn(),
        setSelectedCategories: vi.fn(),
        setSelectedIndexerFilters: vi.fn(),
        setFilterInputState,
        setSortFieldState: vi.fn(),
        setSortDirectionState: vi.fn(),
        setQualityPresetState: vi.fn(),
        setStructuredParamsState: vi.fn(),
        setFacetFiltersState,
        setHasSearched: vi.fn(),
        setResults: vi.fn(),
        setError: vi.fn(),
        setInfo: vi.fn(),
      })
    );

    act(() => {
      result.current.handlePivotMediaSearch({
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "movie",
        imdbId: "tt0068646",
      });
    });

    expect(initialMountRanRef.current).toBe(true);
    expect(setFilterInputState).toHaveBeenCalledWith("");
    expect(setFacetFiltersState).toHaveBeenCalledWith(DEFAULT_FACET_FILTERS);
    expect(buildUrlState).toHaveBeenCalledWith(
      expect.objectContaining({
        f: "",
        facets: DEFAULT_FACET_FILTERS,
      })
    );
    expect(writeUrlState).toHaveBeenCalledTimes(1);
    expect(fetchDataJackett).toHaveBeenCalledWith(
      "",
      expect.objectContaining({
        structured: expect.objectContaining({ imdbId: "tt0068646" }),
      })
    );
  });

  it("marks initialMountRanRef on fetchDataJackettWrapper, valid applySearchState, and handleClearSearch, but not empty applySearchState", () => {
    const stateRef: { current: SearchSyncStateSnapshot } = {
      current: {
        activeSearchQuery: "",
        searchMode: "search",
        indexerSelection: { searchMode: "all", selectedIndexers: [] },
        selectedCategories: [],
        selectedIndexerFilters: [],
        filterInput: "",
        sortField: "Seeders",
        sortDirection: "desc",
        qualityPreset: DEFAULT_QUALITY_PRESET,
        structuredParams: DEFAULT_STRUCTURED_SEARCH_PARAMS,
        facetFilters: DEFAULT_FACET_FILTERS,
      },
    };
    const initialMountRanRef = { current: false };
    const fetchDataJackett = vi.fn();

    const { result } = renderHook(() =>
      useJackettSearchActions({
        stateRef,
        initialMountRanRef,
        searchFormRef: { current: null },
        indexers: [],
        addToRecentSearches: vi.fn(),
        buildUrlState: vi.fn((overrides) => ({
          q: overrides?.q ?? "",
          indexers: [],
          categories: overrides?.categories ?? [],
          fi: [],
          f: "",
          sort: "Seeders" as const,
          dir: "desc" as const,
          facets: DEFAULT_FACET_FILTERS,
        })),
        writeUrlState: vi.fn(),
        fetchDataJackett,
        retryFailedIndexers: vi.fn(),
        resetSearch: vi.fn(),
        announcePolite: vi.fn(),
        setIndexerSelection: vi.fn(),
        setPersistedIndexerSelection: vi.fn(),
        setUrlIndexerOverride: vi.fn(),
        setActiveSearchQuery: vi.fn(),
        setSearchMode: vi.fn(),
        setSelectedCategories: vi.fn(),
        setSelectedIndexerFilters: vi.fn(),
        setFilterInputState: vi.fn(),
        setSortFieldState: vi.fn(),
        setSortDirectionState: vi.fn(),
        setQualityPresetState: vi.fn(),
        setStructuredParamsState: vi.fn(),
        setFacetFiltersState: vi.fn(),
        setHasSearched: vi.fn(),
        setResults: vi.fn(),
        setError: vi.fn(),
        setInfo: vi.fn(),
      })
    );

    // Empty applySearchState returns early and leaves initialMountRanRef false
    act(() => {
      result.current.applySearchState({
        q: "   ",
        indexers: [],
        categories: [],
        fi: [],
        f: "",
        sort: "Seeders",
        dir: "desc",
        facets: DEFAULT_FACET_FILTERS,
      });
    });
    expect(initialMountRanRef.current).toBe(false);
    expect(fetchDataJackett).not.toHaveBeenCalled();

    // Non-empty applySearchState sets initialMountRanRef to true
    act(() => {
      result.current.applySearchState({
        q: "debian",
        indexers: [],
        categories: [],
        fi: [],
        f: "",
        sort: "Seeders",
        dir: "desc",
        facets: DEFAULT_FACET_FILTERS,
      });
    });
    expect(initialMountRanRef.current).toBe(true);

    // fetchDataJackettWrapper sets initialMountRanRef to true
    initialMountRanRef.current = false;
    act(() => {
      result.current.fetchDataJackettWrapper("arch linux");
    });
    expect(initialMountRanRef.current).toBe(true);

    // handleClearSearch sets initialMountRanRef to true
    initialMountRanRef.current = false;
    act(() => {
      result.current.handleClearSearch();
    });
    expect(initialMountRanRef.current).toBe(true);
  });

  it("sets explicit all-indexer transient override on handlePivotMediaSearch and keeps all scope on follow-up retry", () => {
    const stateRef: { current: SearchSyncStateSnapshot } = {
      current: {
        activeSearchQuery: "dune",
        searchMode: "search",
        indexerSelection: {
          searchMode: "selected",
          selectedIndexers: ["1337x"],
        },
        selectedCategories: [2000],
        selectedIndexerFilters: [],
        filterInput: "",
        sortField: "Seeders",
        sortDirection: "desc",
        qualityPreset: DEFAULT_QUALITY_PRESET,
        structuredParams: DEFAULT_STRUCTURED_SEARCH_PARAMS,
        facetFilters: DEFAULT_FACET_FILTERS,
      },
    };
    const setUrlIndexerOverride = vi.fn((next) => {
      if (next) stateRef.current.indexerSelection = next;
    });
    const setPersistedIndexerSelection = vi.fn();
    const fetchDataJackett = vi.fn();
    const buildUrlState = vi.fn((overrides) => ({
      q: overrides?.q ?? stateRef.current.activeSearchQuery,
      indexers:
        overrides?.indexers ??
        (stateRef.current.indexerSelection.searchMode === "selected"
          ? stateRef.current.indexerSelection.selectedIndexers
          : []),
      categories: overrides?.categories ?? stateRef.current.selectedCategories,
      fi: overrides?.fi ?? [],
      f: overrides?.f ?? "",
      sort: "Seeders" as const,
      dir: "desc" as const,
      facets: overrides?.facets ?? DEFAULT_FACET_FILTERS,
      structured: overrides?.structured ?? stateRef.current.structuredParams,
    }));

    const { result } = renderHook(() =>
      useJackettSearchActions({
        stateRef,
        initialMountRanRef: { current: true },
        searchFormRef: { current: null },
        indexers: [],
        addToRecentSearches: vi.fn(),
        buildUrlState,
        writeUrlState: vi.fn(),
        fetchDataJackett,
        retryFailedIndexers: vi.fn(),
        resetSearch: vi.fn(),
        announcePolite: vi.fn(),
        setIndexerSelection: vi.fn(),
        setPersistedIndexerSelection,
        setUrlIndexerOverride,
        setActiveSearchQuery: vi.fn(),
        setSearchMode: vi.fn(),
        setSelectedCategories: vi.fn(),
        setSelectedIndexerFilters: vi.fn(),
        setFilterInputState: vi.fn(),
        setSortFieldState: vi.fn(),
        setSortDirectionState: vi.fn(),
        setQualityPresetState: vi.fn(),
        setStructuredParamsState: vi.fn(),
        setFacetFiltersState: vi.fn(),
        setHasSearched: vi.fn(),
        setResults: vi.fn(),
        setError: vi.fn(),
        setInfo: vi.fn(),
      })
    );

    act(() => {
      result.current.handlePivotMediaSearch({
        searchType: "movie",
        imdbId: "tt1160419",
      });
    });

    expect(setUrlIndexerOverride).toHaveBeenCalledWith({
      selectedIndexers: [],
      searchMode: "all",
    });
    expect(setPersistedIndexerSelection).not.toHaveBeenCalled();

    // Follow-up retry without explicit override queries all indexers
    fetchDataJackett.mockClear();
    act(() => {
      result.current.fetchDataJackettWrapper("");
    });
    expect(fetchDataJackett).toHaveBeenCalledWith(
      "",
      expect.objectContaining({
        indexerSelectionOverride: { selectedIndexers: [], searchMode: "all" },
      })
    );
  });
});
