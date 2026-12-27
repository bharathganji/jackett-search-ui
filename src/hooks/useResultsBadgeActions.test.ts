import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useResultsBadgeActions } from "./useResultsBadgeActions";

describe("useResultsBadgeActions", () => {
  it("toggles row density, badges, release groups, genres, tags, and indexer filters", () => {
    const setFilterInput = vi.fn();
    const setFacets = vi.fn();
    const onToggleIndexerFilter = vi.fn();
    const onClearIndexerFilters = vi.fn();
    const restoreFocus = vi.fn();
    const schedule = vi.fn();

    const { result } = renderHook(() =>
      useResultsBadgeActions({
        setFilterInput,
        setFacets,
        onToggleIndexerFilter,
        onClearIndexerFilters,
        filterInputRef: { current: null },
        saveSearchBtnRef: { current: null },
        restoreFocus,
        schedule,
      })
    );

    expect(result.current.rowDensity).toBe("comfortable");
    act(() => {
      result.current.toggleRowDensity();
    });
    expect(result.current.rowDensity).toBe("compact");

    act(() => {
      result.current.handleBadgeClick("4K", false);
      result.current.handleBadgeClick("4K", true);
      result.current.handleReleaseGroupClick("YIFY", false);
      result.current.handleReleaseGroupClick("YIFY", true);
      result.current.handleFilterReleaseGroup("SPARKS");
      result.current.handleFilterGenre("Action");
      result.current.handleFilterTag("freeleech");
      result.current.handleIndexerClick("1337x", false);
      result.current.handleIndexerClick("1337x", true);
    });

    expect(setFacets).toHaveBeenCalledTimes(5);
    expect(setFilterInput).toHaveBeenCalledTimes(3);
    expect(onToggleIndexerFilter).toHaveBeenCalledWith("1337x");
  });
});
