import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";
import { readBootstrapUrlSearchState } from "@/lib/urlSearchStateDefaults";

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

  it("dispatches URL-selected and persisted-selected searches immediately while indexersLoaded is false without duplicating when valid indexers load", () => {
    vi.useRealTimers();
    const fetchUrlSelected = vi.fn();
    const addRecentUrl = vi.fn();
    const urlMountRef = { current: false };
    const urlStateRef = {
      current: makeSnapshot({ activeSearchQuery: "ubuntu" }),
    };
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
          stateRef: urlStateRef,
          initialMountRanRef: urlMountRef,
          searchFormRef: { current: null },
          indexersLoaded,
          indexers,
          persistedIndexerSelection: {
            searchMode: "all",
            selectedIndexers: [],
          },
          addToRecentSearches: addRecentUrl,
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

    expect(fetchUrlSelected).toHaveBeenCalledTimes(1);
    expect(fetchUrlSelected).toHaveBeenCalledWith("ubuntu", {
      categories: [],
      structured: DEFAULT_STRUCTURED_SEARCH_PARAMS,
      mode: "search",
      indexerSelectionOverride: {
        searchMode: "selected",
        selectedIndexers: ["1337x"],
      },
    });
    expect(addRecentUrl).not.toHaveBeenCalled();

    rerenderUrlSelected({
      indexersLoaded: true,
      indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
    });
    expect(fetchUrlSelected).toHaveBeenCalledTimes(1);
    expect(addRecentUrl).toHaveBeenCalledWith("ubuntu", {
      indexers: ["1337x"],
    });

    const fetchPersistedSelected = vi.fn();
    const addRecentPersisted = vi.fn();
    const persistedMountRef = { current: false };
    const persistedStateRef = {
      current: makeSnapshot({ activeSearchQuery: "ubuntu" }),
    };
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
          stateRef: persistedStateRef,
          initialMountRanRef: persistedMountRef,
          searchFormRef: { current: null },
          indexersLoaded,
          indexers,
          persistedIndexerSelection: {
            searchMode: "selected",
            selectedIndexers: ["1337x"],
          },
          addToRecentSearches: addRecentPersisted,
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

    expect(fetchPersistedSelected).toHaveBeenCalledTimes(1);
    expect(fetchPersistedSelected).toHaveBeenCalledWith("ubuntu", {
      categories: [],
      structured: DEFAULT_STRUCTURED_SEARCH_PARAMS,
      mode: "search",
      indexerSelectionOverride: {
        searchMode: "selected",
        selectedIndexers: ["1337x"],
      },
    });
    rerenderPersisted({
      indexersLoaded: true,
      indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
    });
    expect(fetchPersistedSelected).toHaveBeenCalledTimes(1);
    expect(addRecentPersisted).toHaveBeenCalledWith("ubuntu", {
      indexers: ["1337x"],
    });
  });

  it("falls back to all-indexers when all optimistically dispatched single or multiple indexers are invalid", () => {
    vi.useRealTimers();
    for (const invalidIds of [["removed-1"], ["removed-1", "removed-2"]]) {
      const fetchDataJackett = vi.fn();
      const resetSearch = vi.fn();
      const setError = vi.fn();
      const setInfo = vi.fn();
      const addToRecentSearches = vi.fn();
      const stateRef = {
        current: makeSnapshot({ activeSearchQuery: "matrix" }),
      };
      const fallbackMountRef = { current: false };

      const { rerender } = renderHook(
        ({ indexersLoaded, indexers }) =>
          useSearchUrlSync({
            initialUrlState: {
              q: "matrix",
              indexers: invalidIds,
              categories: [2000],
              fi: [],
              f: "",
              sort: "Seeders",
              dir: "desc",
              facets: DEFAULT_FACET_FILTERS,
            },
            stateRef,
            initialMountRanRef: fallbackMountRef,
            searchFormRef: { current: null },
            indexersLoaded,
            indexers,
            persistedIndexerSelection: {
              searchMode: "all",
              selectedIndexers: [],
            },
            addToRecentSearches,
            fetchDataJackett,
            getSearchGeneration: () => 1,
            resetSearch,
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
            setError,
            setInfo,
          }),
        {
          initialProps: {
            indexersLoaded: false,
            indexers: [] as Array<{ id: string; site_link: string }>,
          },
        }
      );

      expect(fetchDataJackett).toHaveBeenCalledTimes(1);

      rerender({
        indexersLoaded: true,
        indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
      });

      expect(resetSearch).toHaveBeenCalledTimes(1);
      expect(setError).toHaveBeenCalledWith(null);
      expect(setInfo).toHaveBeenCalledWith(null);
      expect(fetchDataJackett).toHaveBeenCalledTimes(2);
      expect(fetchDataJackett).toHaveBeenLastCalledWith("matrix", {
        categories: [2000],
        structured: DEFAULT_STRUCTURED_SEARCH_PARAMS,
        mode: "search",
        indexerSelectionOverride: { searchMode: "all", selectedIndexers: [] },
      });
      // Recent search must not store invalid-only indexer IDs
      expect(addToRecentSearches).toHaveBeenCalledTimes(1);
      expect(addToRecentSearches).toHaveBeenCalledWith("matrix", {
        categories: [2000],
      });
    }
  });

  it("does not restart on partial-invalid indexers or failed /api/indexers, and aborts reconciliation if generation changed", () => {
    vi.useRealTimers();

    // 1. Partial-invalid: one valid, one invalid -> no restart, records only valid IDs
    const fetchPartial = vi.fn();
    const addRecentPartial = vi.fn();
    const partialMountRef = { current: false };
    const partialStateRef = {
      current: makeSnapshot({ activeSearchQuery: "matrix" }),
    };
    const { rerender: rerenderPartial } = renderHook(
      ({ indexersLoaded, indexers }) =>
        useSearchUrlSync({
          initialUrlState: {
            q: "matrix",
            indexers: ["1337x", "removed-1"],
            categories: [],
            fi: [],
            f: "",
            sort: "Seeders",
            dir: "desc",
            facets: DEFAULT_FACET_FILTERS,
          },
          stateRef: partialStateRef,
          initialMountRanRef: partialMountRef,
          searchFormRef: { current: null },
          indexersLoaded,
          indexers,
          persistedIndexerSelection: {
            searchMode: "all",
            selectedIndexers: [],
          },
          addToRecentSearches: addRecentPartial,
          fetchDataJackett: fetchPartial,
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
    expect(fetchPartial).toHaveBeenCalledTimes(1);
    rerenderPartial({
      indexersLoaded: true,
      indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
    });
    expect(fetchPartial).toHaveBeenCalledTimes(1);
    expect(addRecentPartial).toHaveBeenCalledWith("matrix", {
      indexers: ["1337x"],
    });

    // 2. Failed/empty /api/indexers -> no restart
    const fetchEmpty = vi.fn();
    const emptyMountRef = { current: false };
    const emptyStateRef = {
      current: makeSnapshot({ activeSearchQuery: "matrix" }),
    };
    const { rerender: rerenderEmpty } = renderHook(
      ({ indexersLoaded, indexers }) =>
        useSearchUrlSync({
          initialUrlState: {
            q: "matrix",
            indexers: ["1337x"],
            categories: [],
            fi: [],
            f: "",
            sort: "Seeders",
            dir: "desc",
            facets: DEFAULT_FACET_FILTERS,
          },
          stateRef: emptyStateRef,
          initialMountRanRef: emptyMountRef,
          searchFormRef: { current: null },
          indexersLoaded,
          indexers,
          persistedIndexerSelection: {
            searchMode: "all",
            selectedIndexers: [],
          },
          addToRecentSearches: vi.fn(),
          fetchDataJackett: fetchEmpty,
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
    expect(fetchEmpty).toHaveBeenCalledTimes(1);
    rerenderEmpty({ indexersLoaded: true, indexers: [] });
    expect(fetchEmpty).toHaveBeenCalledTimes(1);

    // 3. Generation changed (user cancelled or started new search) -> no fallback redispatch
    let currentGen = 1;
    const fetchCancelled = vi.fn();
    const cancelledMountRef = { current: false };
    const cancelledStateRef = {
      current: makeSnapshot({ activeSearchQuery: "matrix" }),
    };
    const { rerender: rerenderCancelled } = renderHook(
      ({ indexersLoaded, indexers }) =>
        useSearchUrlSync({
          initialUrlState: {
            q: "matrix",
            indexers: ["removed-1"],
            categories: [],
            fi: [],
            f: "",
            sort: "Seeders",
            dir: "desc",
            facets: DEFAULT_FACET_FILTERS,
          },
          stateRef: cancelledStateRef,
          initialMountRanRef: cancelledMountRef,
          searchFormRef: { current: null },
          indexersLoaded,
          indexers,
          persistedIndexerSelection: {
            searchMode: "all",
            selectedIndexers: [],
          },
          addToRecentSearches: vi.fn(),
          fetchDataJackett: fetchCancelled,
          getSearchGeneration: () => currentGen,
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
    expect(fetchCancelled).toHaveBeenCalledTimes(1);
    // Simulate user cancel incrementing generation before indexers load
    currentGen = 2;
    rerenderCancelled({
      indexersLoaded: true,
      indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
    });
    expect(fetchCancelled).toHaveBeenCalledTimes(1);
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

  it("dispatches first search and records recent search with URL indexers and categories from readBootstrapUrlSearchState", () => {
    const { state: bootstrapState } = readBootstrapUrlSearchState(
      "?q=dune&indexers=1337x,nyaasi&cat=2000,2045"
    );
    const fetchDataJackett = vi.fn();
    const addToRecentSearches = vi.fn();
    const initialMountRanRef = { current: false };
    const stateRef = {
      current: makeSnapshot({
        activeSearchQuery: bootstrapState.q,
        indexerSelection: {
          searchMode: "selected",
          selectedIndexers: bootstrapState.indexers,
        },
        selectedCategories: bootstrapState.categories,
      }),
    };

    const { rerender } = renderHook(
      ({ indexersLoaded, indexers }) =>
        useSearchUrlSync({
          initialUrlState: bootstrapState,
          stateRef,
          initialMountRanRef,
          searchFormRef: { current: null },
          indexersLoaded,
          indexers,
          persistedIndexerSelection: {
            searchMode: "all",
            selectedIndexers: [],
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
        }),
      {
        initialProps: {
          indexersLoaded: false,
          indexers: [] as Array<{ id: string; site_link: string }>,
        },
      }
    );

    expect(fetchDataJackett).toHaveBeenCalledTimes(1);
    expect(fetchDataJackett).toHaveBeenCalledWith("dune", {
      categories: [2000, 2045],
      structured: DEFAULT_STRUCTURED_SEARCH_PARAMS,
      mode: "search",
      indexerSelectionOverride: {
        searchMode: "selected",
        selectedIndexers: ["1337x", "nyaasi"],
      },
    });

    rerender({
      indexersLoaded: true,
      indexers: [
        { id: "1337x", site_link: "https://1337x.to" },
        { id: "nyaasi", site_link: "https://nyaa.si" },
      ],
    });
    expect(addToRecentSearches).toHaveBeenCalledWith("dune", {
      indexers: ["1337x", "nyaasi"],
      categories: [2000, 2045],
    });
  });
});
