import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";

import {
  type UseJackettSearchSecondaryActionsOptions,
  useJackettSearchSecondaryActions,
} from "./useJackettSearchSecondaryActions";

function createOptions(): UseJackettSearchSecondaryActionsOptions {
  return {
    stateRef: {
      current: {
        activeSearchQuery: "dune",
        searchMode: "search",
        selectedCategories: [2000],
        selectedIndexerFilters: [],
        filterInput: "",
        sortField: "Seeders",
        sortDirection: "desc",
        qualityPreset: DEFAULT_QUALITY_PRESET,
        structuredParams: DEFAULT_STRUCTURED_SEARCH_PARAMS,
        facetFilters: DEFAULT_FACET_FILTERS,
        indexerSelection: {
          selectedIndexers: ["idx1"],
          searchMode: "selected",
        },
      },
    },
    initialMountRanRef: { current: false },
    searchFormRef: {
      current: {
        setQuery: vi.fn(),
        focus: vi.fn(),
      },
    },
    indexers: [{ id: "idx1", site_link: "" }],
    writeUrlState: vi.fn(),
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
    fetchDataJackettWrapper: vi.fn(),
  };
}

describe("useJackettSearchSecondaryActions", () => {
  it("notifies info and announces politely", () => {
    const opts = createOptions();
    const { result } = renderHook(() => useJackettSearchSecondaryActions(opts));

    act(() => {
      result.current.notifyInfo("Saved!");
    });

    expect(opts.setInfo).toHaveBeenCalledWith("Saved!");
    expect(opts.announcePolite).toHaveBeenCalledWith("Saved!");
  });

  it("clears search state, resets URL, announces, and focuses search", () => {
    const opts = createOptions();
    const { result } = renderHook(() => useJackettSearchSecondaryActions(opts));

    act(() => {
      result.current.handleClearSearch();
    });

    expect(opts.resetSearch).toHaveBeenCalledTimes(1);
    expect(opts.setActiveSearchQuery).toHaveBeenCalledWith("");
    expect(opts.setHasSearched).toHaveBeenCalledWith(false);
    expect(opts.announcePolite).toHaveBeenCalledWith("Returned to homepage");
    expect(opts.searchFormRef.current?.focus).toHaveBeenCalledTimes(1);
  });

  it("retries failed indexers and switches to all indexers", () => {
    const opts = createOptions();
    const { result } = renderHook(() => useJackettSearchSecondaryActions(opts));

    act(() => {
      result.current.handleRetryFailedIndexers(["idx1"]);
      result.current.handleSearchAllIndexers();
    });

    expect(opts.retryFailedIndexers).toHaveBeenCalledWith(
      "dune",
      ["idx1"],
      expect.objectContaining({ force: true, mode: "search" })
    );
    expect(opts.setIndexerSelection).toHaveBeenCalledWith({
      selectedIndexers: ["idx1"],
      searchMode: "all",
    });
    expect(opts.fetchDataJackettWrapper).toHaveBeenCalledWith(
      "dune",
      expect.objectContaining({
        indexerSelectionOverride: {
          selectedIndexers: ["idx1"],
          searchMode: "all",
        },
      })
    );
  });
});
