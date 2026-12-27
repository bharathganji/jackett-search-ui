import { describe, expect, it, vi } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";

import {
  type SearchSyncStateSnapshot,
  type SearchUrlSyncRefs,
  type SearchUrlSyncSetters,
  applyPopStateRestoration,
  buildSyncRecentMeta,
  resolveInitialUrlDispatchPlan,
} from "./searchUrlSyncHelpers";
import type { UrlSearchState } from "./useUrlSearchState";

function makeUrlState(overrides: Partial<UrlSearchState> = {}): UrlSearchState {
  return {
    q: "",
    mode: undefined,
    indexers: [],
    categories: [],
    fi: [],
    f: "",
    sort: "Seeders",
    dir: "desc",
    qualityPreset: DEFAULT_QUALITY_PRESET,
    structured: DEFAULT_STRUCTURED_SEARCH_PARAMS,
    facets: DEFAULT_FACET_FILTERS,
    ...overrides,
  };
}

function makeSetters(): SearchUrlSyncSetters {
  return {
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
}

function makeRefs(): SearchUrlSyncRefs {
  const snapshot: SearchSyncStateSnapshot = {
    activeSearchQuery: "",
    searchMode: "search",
    indexerSelection: { selectedIndexers: [], searchMode: "all" },
    selectedCategories: [],
    selectedIndexerFilters: [],
    filterInput: "",
    sortField: "Seeders",
    sortDirection: "desc",
    qualityPreset: DEFAULT_QUALITY_PRESET,
    structuredParams: DEFAULT_STRUCTURED_SEARCH_PARAMS,
    facetFilters: DEFAULT_FACET_FILTERS,
  };
  return {
    stateRef: { current: snapshot },
    initialMountRanRef: { current: false },
    searchFormRef: { current: { setQuery: vi.fn(), focusInput: vi.fn() } },
  };
}

describe("searchUrlSyncHelpers", () => {
  it("builds recent search metadata omitting empty fields", () => {
    expect(
      buildSyncRecentMeta([], [], DEFAULT_STRUCTURED_SEARCH_PARAMS)
    ).toEqual({});
    expect(
      buildSyncRecentMeta([2000], ["nyaa"], {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        imdbId: "tt1234567",
      })
    ).toEqual({
      categories: [2000],
      indexers: ["nyaa"],
      structured: {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        imdbId: "tt1234567",
      },
    });
  });

  it("applies popstate restoration for active search and empty homepage URLs", () => {
    const refs = makeRefs();
    const setters = makeSetters();
    const fetchDataJackett = vi.fn();
    const resetSearch = vi.fn();

    applyPopStateRestoration(
      makeUrlState({ q: "dune", indexers: ["1337x"], categories: [2000] }),
      refs,
      setters,
      { fetchDataJackett, resetSearch }
    );

    expect(refs.initialMountRanRef.current).toBe(true);
    expect(resetSearch).toHaveBeenCalledTimes(1);
    expect(setters.setHasSearched).toHaveBeenCalledWith(true);
    expect(setters.setUrlIndexerOverride).toHaveBeenCalledWith({
      selectedIndexers: ["1337x"],
      searchMode: "selected",
    });
    expect(fetchDataJackett).toHaveBeenCalledWith("dune", {
      categories: [2000],
      structured: DEFAULT_STRUCTURED_SEARCH_PARAMS,
      mode: "search",
      indexerSelectionOverride: {
        selectedIndexers: ["1337x"],
        searchMode: "selected",
      },
    });

    applyPopStateRestoration(makeUrlState(), refs, setters, {
      fetchDataJackett,
      resetSearch,
    });
    expect(setters.setUrlIndexerOverride).toHaveBeenLastCalledWith(null);
    expect(setters.setHasSearched).toHaveBeenLastCalledWith(false);
    expect(setters.setResults).toHaveBeenCalledWith([]);
  });

  it("resolves initial URL dispatch plan for empty, browse, and optimistic selected states", () => {
    expect(
      resolveInitialUrlDispatchPlan(
        makeUrlState(),
        { selectedIndexers: [], searchMode: "all" },
        [],
        true
      )
    ).toBeNull();

    const optimistic = resolveInitialUrlDispatchPlan(
      makeUrlState({ q: "  ubuntu ", indexers: ["nyaa"] }),
      { selectedIndexers: [], searchMode: "all" },
      [],
      false
    );
    expect(optimistic).toMatchObject({
      trimmedQuery: "ubuntu",
      initialMode: "search",
      isOptimisticSelected: true,
      shouldRecordRecent: true,
      effectiveSelection: {
        selectedIndexers: ["nyaa"],
        searchMode: "selected",
      },
    });

    const browsePlan = resolveInitialUrlDispatchPlan(
      makeUrlState({ mode: "browse" }),
      { selectedIndexers: ["missing"], searchMode: "selected" },
      [{ id: "1337x", site_link: "https://1337x.to" }],
      true
    );
    expect(browsePlan).toMatchObject({
      trimmedQuery: "",
      initialMode: "browse",
      isOptimisticSelected: false,
      shouldRecordRecent: false,
      effectiveSelection: { selectedIndexers: [], searchMode: "all" },
    });
  });
});
