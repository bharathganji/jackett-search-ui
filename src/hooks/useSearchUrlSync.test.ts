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
});
