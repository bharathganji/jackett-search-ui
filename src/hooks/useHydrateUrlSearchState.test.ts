import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useHydrateUrlSearchState } from "./useHydrateUrlSearchState";

describe("useHydrateUrlSearchState", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
  });

  it("hydrates non-bootstrap URL query params lazily when hasQueryParams is true", async () => {
    window.history.replaceState(
      {},
      "",
      "/?q=dune&sort=Size&dir=asc&cat=2045&fi=1337x&f=1080p"
    );
    const setSelectedIndexerFilters = vi.fn();
    const setFilterInputState = vi.fn();
    const setSortFieldState = vi.fn();
    const setSortDirectionState = vi.fn();

    renderHook(() =>
      useHydrateUrlSearchState({
        hasQueryParams: true,
        setSelectedIndexerFilters,
        setFilterInputState,
        setSortFieldState,
        setSortDirectionState,
        setQualityPresetState: vi.fn(),
        setFacetFiltersState: vi.fn(),
        setStructuredParamsState: vi.fn(),
      })
    );

    await waitFor(() => {
      expect(setSortFieldState).toHaveBeenCalledWith("Size");
    });
    expect(setSortDirectionState).toHaveBeenCalledWith("asc");
    expect(setSelectedIndexerFilters).toHaveBeenCalledWith(["1337x"]);
    expect(setFilterInputState).toHaveBeenCalledWith("1080p");
  });
});
