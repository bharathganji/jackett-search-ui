import { createRef } from "react";

import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { useResultsSelection } from "./useResultsSelection";

function makeResult(id: string, title: string): JackettSearchResult {
  return {
    Title: title,
    IndexerId: "idx",
    Size: 1000,
    Seeders: 10,
    Leechers: 1,
    Year: 2024,
    Link: "",
    Details: "",
    InfoHash: id,
    MagnetUri: `magnet:?xt=urn:btih:${id}`,
  };
}

describe("useResultsSelection", () => {
  it("generates occurrence-indexed rowKeys, supports shift-click range select, select-all, clear, and resets on query change", () => {
    const r1 = makeResult("aaa", "First");
    const r2 = makeResult("aaa", "First"); // duplicate row id -> gets #1 suffix
    const r3 = makeResult("bbb", "Third");
    const announcePolite = vi.fn();
    const restoreFocus = vi.fn();
    const filterInputRef = createRef<HTMLInputElement>();

    const { result, rerender } = renderHook(
      ({ query }: { query: string }) =>
        useResultsSelection({
          sortedResults: [r1, r2, r3],
          searchQuery: query,
          announcePolite,
          restoreFocus,
          filterInputRef,
        }),
      { initialProps: { query: "ubuntu" } }
    );

    expect(result.current.rowKeys).toHaveLength(3);
    expect(result.current.rowKeys[1]).toBe(`${result.current.rowKeys[0]}#1`);

    // Select first row, then shift-click third row -> selects all 3
    act(() => {
      result.current.handleToggleRowSelect(
        result.current.rowKeys[0]!,
        0,
        false
      );
    });
    expect(result.current.selectedVisibleCount).toBe(1);
    expect(result.current.someVisibleSelected).toBe(true);

    act(() => {
      result.current.handleToggleRowSelect(result.current.rowKeys[2]!, 2, true);
    });
    expect(result.current.selectedVisibleCount).toBe(3);
    expect(result.current.allVisibleSelected).toBe(true);

    // Toggle select-all clears all visible
    act(() => {
      result.current.handleToggleSelectAll();
    });
    expect(result.current.selectedVisibleCount).toBe(0);

    // Toggle select-all selects all visible
    act(() => {
      result.current.handleToggleSelectAll();
    });
    expect(result.current.selectedVisibleCount).toBe(3);

    // Clear selection resets and restores focus
    act(() => {
      result.current.handleClearSelection();
    });
    expect(result.current.selectedVisibleCount).toBe(0);
    expect(restoreFocus).toHaveBeenCalled();

    // Changing searchQuery resets selection
    act(() => {
      result.current.handleToggleRowSelect(
        result.current.rowKeys[0]!,
        0,
        false
      );
    });
    expect(result.current.selectedVisibleCount).toBe(1);

    rerender({ query: "debian" });
    expect(result.current.selectedVisibleCount).toBe(0);
  });
});
