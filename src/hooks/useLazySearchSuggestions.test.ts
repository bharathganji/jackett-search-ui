import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useLazySearchSuggestions } from "./useLazySearchSuggestions";

describe("useLazySearchSuggestions", () => {
  it("lazily loads suggestion builder and keyboard navigation on ensureLoaded", async () => {
    const setActiveRow = vi.fn();
    const setActiveCol = vi.fn();
    const { result } = renderHook(() =>
      useLazySearchSuggestions({
        query: "ubu",
        recentEntries: [{ query: "ubuntu", categories: [] }],
        savedSearches: [],
        includeSavedSearches: false,
        activeRow: -1,
        activeCol: 0,
        setActiveRow,
        setActiveCol,
        rowHasSaveAction: () => false,
      })
    );

    act(() => {
      result.current.ensureLoaded();
    });

    await waitFor(() => {
      expect(result.current.suggestions.length).toBeGreaterThan(0);
    });
    expect(result.current.suggestions[0]?.text).toBe("ubuntu");
    expect(
      result.current.resolveKeyDown({
        key: "ArrowDown",
        dropdownOpen: true,
        gridVisible: true,
        activeRow: -1,
        activeCol: 0,
        rowCount: 1,
        getMaxCol: () => 1,
      })
    ).toEqual({ type: "move", row: 0, col: 0 });
  });
});
