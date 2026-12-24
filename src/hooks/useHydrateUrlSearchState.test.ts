import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useHydrateUrlSearchState } from "./useHydrateUrlSearchState";

describe("useHydrateUrlSearchState", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
  });

  it("hydrates non-bootstrap URL query params lazily when hasQueryParams is true", async () => {
    window.history.replaceState({}, "", "/?q=dune&sort=Size&dir=asc&cat=2045");
    const setSelectedCategories = vi.fn();
    const setSortFieldState = vi.fn();
    const setSortDirectionState = vi.fn();

    renderHook(() =>
      useHydrateUrlSearchState({
        hasQueryParams: true,
        setUrlIndexerOverride: vi.fn(),
        setSelectedCategories,
        setSelectedIndexerFilters: vi.fn(),
        setFilterInputState: vi.fn(),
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
    expect(setSelectedCategories).toHaveBeenCalledWith([2045]);
  });
});
