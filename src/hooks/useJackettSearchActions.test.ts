import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  DEFAULT_FACET_FILTERS,
  DEFAULT_QUALITY_PRESET,
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
} from "@/types/search";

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

    const { result } = renderHook(() =>
      useJackettSearchActions({
        stateRef,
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
});
