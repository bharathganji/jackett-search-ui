import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_FACET_FILTERS,
  DEFAULT_QUALITY_PRESET,
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
} from "@/types/search";

import {
  type SearchSyncStateSnapshot,
  useSearchUrlSync,
} from "./useSearchUrlSync";

function makeSnapshot(
  overrides: Partial<SearchSyncStateSnapshot> = {}
): SearchSyncStateSnapshot {
  return {
    activeSearchQuery: "dune",
    searchMode: "search",
    indexerSelection: { searchMode: "all", selectedIndexers: [] },
    selectedCategories: [],
    selectedIndexerFilters: [],
    filterInput: "1080p",
    sortField: "Seeders",
    sortDirection: "desc",
    qualityPreset: DEFAULT_QUALITY_PRESET,
    structuredParams: DEFAULT_STRUCTURED_SEARCH_PARAMS,
    facetFilters: DEFAULT_FACET_FILTERS,
    ...overrides,
  };
}

describe("useSearchUrlSync", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    window.history.replaceState({}, "", "/");
  });

  it("supports functional updaters in setFilterInput and updates URL state", () => {
    const stateRef = { current: makeSnapshot() };
    const setFilterInputState = vi.fn((next: string) => {
      stateRef.current.filterInput = next;
    });

    const { result } = renderHook(() =>
      useSearchUrlSync({
        initialUrlState: {
          q: "",
          indexers: [],
          categories: [],
          fi: [],
          f: "",
          sort: "Seeders",
          dir: "desc",
          facets: DEFAULT_FACET_FILTERS,
        },
        stateRef,
        initialMountRanRef: { current: true },
        searchFormRef: { current: null },
        persistedIndexerSelection: { searchMode: "all", selectedIndexers: [] },
        addToRecentSearches: vi.fn(),
        fetchDataJackett: vi.fn(),
        resetSearch: vi.fn(),
        setActiveSearchQuery: vi.fn(),
        setSearchMode: vi.fn(),
        setSelectedCategories: vi.fn(),
        setSelectedIndexerFilters: vi.fn(),
        setFilterInputState,
        setSortFieldState: vi.fn(),
        setSortDirectionState: vi.fn(),
        setQualityPresetState: vi.fn(),
        setStructuredParamsState: vi.fn(),
        setFacetFiltersState: vi.fn(),
        setUrlIndexerOverride: vi.fn(),
        setHasSearched: vi.fn(),
        setResults: vi.fn(),
        setError: vi.fn(),
        setInfo: vi.fn(),
      })
    );

    act(() => {
      result.current.setFilterInput((prev) => `${prev} -cam`);
      vi.advanceTimersByTime(350);
    });

    expect(setFilterInputState).toHaveBeenCalledWith("1080p -cam");
    expect(window.location.search).toContain("f=1080p+-cam");
    vi.useRealTimers();
  });

  it("starts all-indexers URL searches immediately while indexersLoaded is false and does not duplicate when indexersLoaded flips true", () => {
    vi.useRealTimers();
    const stateRef = { current: makeSnapshot({ activeSearchQuery: "ubuntu" }) };
    const initialMountRanRef = { current: false };
    const fetchDataJackett = vi.fn();
    const addToRecentSearches = vi.fn();

    const baseProps = {
      initialUrlState: {
        q: "ubuntu",
        indexers: [] as string[],
        categories: [2000],
        fi: [] as string[],
        f: "",
        sort: "Seeders" as const,
        dir: "desc" as const,
        facets: DEFAULT_FACET_FILTERS,
      },
      stateRef,
      initialMountRanRef,
      searchFormRef: { current: null },
      persistedIndexerSelection: {
        searchMode: "all" as const,
        selectedIndexers: [] as string[],
      },
      addToRecentSearches,
      fetchDataJackett,
      resetSearch: vi.fn(),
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
      setUrlIndexerOverride: vi.fn(),
      setHasSearched: vi.fn(),
      setResults: vi.fn(),
      setError: vi.fn(),
      setInfo: vi.fn(),
    };

    const { rerender } = renderHook(
      ({ indexersLoaded, indexers }) =>
        useSearchUrlSync({ ...baseProps, indexersLoaded, indexers }),
      {
        initialProps: {
          indexersLoaded: false,
          indexers: [] as Array<{ id: string; site_link: string }>,
        },
      }
    );

    expect(fetchDataJackett).toHaveBeenCalledTimes(1);
    expect(fetchDataJackett).toHaveBeenCalledWith("ubuntu", {
      categories: [2000],
      structured: DEFAULT_STRUCTURED_SEARCH_PARAMS,
      mode: "search",
      indexerSelectionOverride: { searchMode: "all", selectedIndexers: [] },
    });
    expect(addToRecentSearches).toHaveBeenCalledTimes(1);

    rerender({
      indexersLoaded: true,
      indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
    });

    expect(fetchDataJackett).toHaveBeenCalledTimes(1);
  });

  it("waits for indexersLoaded when URL specifies indexers or persisted selection is selected", () => {
    vi.useRealTimers();
    const fetchUrlSelected = vi.fn();
    const { rerender: rerenderUrlSelected } = renderHook(
      ({ indexersLoaded, indexers }) =>
        useSearchUrlSync({
          initialUrlState: {
            q: "ubuntu",
            indexers: ["1337x"],
            categories: [],
            fi: [],
            f: "",
            sort: "Seeders",
            dir: "desc",
            facets: DEFAULT_FACET_FILTERS,
          },
          stateRef: { current: makeSnapshot() },
          initialMountRanRef: { current: false },
          searchFormRef: { current: null },
          indexersLoaded,
          indexers,
          persistedIndexerSelection: {
            searchMode: "all",
            selectedIndexers: [],
          },
          addToRecentSearches: vi.fn(),
          fetchDataJackett: fetchUrlSelected,
          resetSearch: vi.fn(),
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
          setUrlIndexerOverride: vi.fn(),
          setHasSearched: vi.fn(),
          setResults: vi.fn(),
          setError: vi.fn(),
          setInfo: vi.fn(),
        }),
      {
        initialProps: {
          indexersLoaded: false,
          indexers: [] as Array<{ id: string; site_link: string }>,
        },
      }
    );

    expect(fetchUrlSelected).not.toHaveBeenCalled();

    rerenderUrlSelected({
      indexersLoaded: true,
      indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
    });
    expect(fetchUrlSelected).toHaveBeenCalledTimes(1);

    const fetchPersistedSelected = vi.fn();
    const { rerender: rerenderPersisted } = renderHook(
      ({ indexersLoaded, indexers }) =>
        useSearchUrlSync({
          initialUrlState: {
            q: "ubuntu",
            indexers: [],
            categories: [],
            fi: [],
            f: "",
            sort: "Seeders",
            dir: "desc",
            facets: DEFAULT_FACET_FILTERS,
          },
          stateRef: { current: makeSnapshot() },
          initialMountRanRef: { current: false },
          searchFormRef: { current: null },
          indexersLoaded,
          indexers,
          persistedIndexerSelection: {
            searchMode: "selected",
            selectedIndexers: ["1337x"],
          },
          addToRecentSearches: vi.fn(),
          fetchDataJackett: fetchPersistedSelected,
          resetSearch: vi.fn(),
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
          setUrlIndexerOverride: vi.fn(),
          setHasSearched: vi.fn(),
          setResults: vi.fn(),
          setError: vi.fn(),
          setInfo: vi.fn(),
        }),
      {
        initialProps: {
          indexersLoaded: false,
          indexers: [] as Array<{ id: string; site_link: string }>,
        },
      }
    );

    expect(fetchPersistedSelected).not.toHaveBeenCalled();
    rerenderPersisted({
      indexersLoaded: true,
      indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
    });
    expect(fetchPersistedSelected).toHaveBeenCalledTimes(1);
  });

  it("sets explicit all-indexer override on popstate for active search URLs without indexers and clears to null for empty homepage URL", () => {
    vi.useRealTimers();
    const stateRef = {
      current: makeSnapshot({
        indexerSelection: {
          searchMode: "selected",
          selectedIndexers: ["1337x"],
        },
      }),
    };
    const setUrlIndexerOverride = vi.fn();
    const fetchDataJackett = vi.fn();

    const { result } = renderHook(() =>
      useSearchUrlSync({
        initialUrlState: {
          q: "",
          indexers: [],
          categories: [],
          fi: [],
          f: "",
          sort: "Seeders",
          dir: "desc",
          facets: DEFAULT_FACET_FILTERS,
        },
        stateRef,
        initialMountRanRef: { current: true },
        searchFormRef: { current: null },
        persistedIndexerSelection: {
          searchMode: "selected",
          selectedIndexers: ["1337x"],
        },
        addToRecentSearches: vi.fn(),
        fetchDataJackett,
        resetSearch: vi.fn(),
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
        setUrlIndexerOverride,
        setHasSearched: vi.fn(),
        setResults: vi.fn(),
        setError: vi.fn(),
        setInfo: vi.fn(),
      })
    );

    // Popstate to an active search URL with no `indexers` param
    window.history.replaceState({}, "", "/?q=ubuntu");
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    expect(setUrlIndexerOverride).toHaveBeenCalledWith({
      selectedIndexers: [],
      searchMode: "all",
    });
    expect(fetchDataJackett).toHaveBeenCalledWith(
      "ubuntu",
      expect.objectContaining({
        indexerSelectionOverride: { selectedIndexers: [], searchMode: "all" },
      })
    );

    // Subsequent URL refinements omit `indexers` when stateRef reflects the explicit all override
    stateRef.current.indexerSelection = {
      selectedIndexers: [],
      searchMode: "all",
    };
    expect(result.current.buildUrlState({ sort: "Size" }).indexers).toEqual([]);

    // Popstate to empty homepage URL clears override back to null
    setUrlIndexerOverride.mockClear();
    window.history.replaceState({}, "", "/");
    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    expect(setUrlIndexerOverride).toHaveBeenCalledWith(null);
  });
});
