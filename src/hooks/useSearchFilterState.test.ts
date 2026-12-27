import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";
import type { UrlSearchState } from "@/lib/urlSearchStateDefaults";

import { useSearchFilterState } from "./useSearchFilterState";

function makeInitialUrl(
  overrides: Partial<UrlSearchState> = {}
): UrlSearchState {
  return {
    q: "dune",
    mode: "browse",
    indexers: ["1337x"],
    categories: [2000],
    fi: ["1337x"],
    f: "1080p",
    sort: "Size",
    dir: "asc",
    qualityPreset: "4k_hdr",
    structured: DEFAULT_STRUCTURED_SEARCH_PARAMS,
    facets: DEFAULT_FACET_FILTERS,
    ...overrides,
  };
}

describe("useSearchFilterState", () => {
  it("initializes from URL state, prefers urlIndexerOverride, and resets to defaults", () => {
    const { result } = renderHook(() =>
      useSearchFilterState(makeInitialUrl(), false)
    );

    expect(result.current.activeSearchQuery).toBe("dune");
    expect(result.current.searchMode).toBe("browse");
    expect(result.current.indexerSelection).toEqual({
      searchMode: "selected",
      selectedIndexers: ["1337x"],
    });

    act(() => {
      result.current.setIndexerSelection({
        searchMode: "all",
        selectedIndexers: [],
      });
    });
    expect(result.current.urlIndexerOverride).toBeNull();
    expect(result.current.indexerSelection.searchMode).toBe("all");

    act(() => {
      result.current.resetFilterState();
    });
    expect(result.current.activeSearchQuery).toBe("");
    expect(result.current.searchMode).toBe("search");
    expect(result.current.selectedCategories).toEqual([]);
    expect(result.current.qualityPreset).toBe(DEFAULT_QUALITY_PRESET);
  });
});
