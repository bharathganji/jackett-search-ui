import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useIndexerStatusTracker } from "./useIndexerStatusTracker";

describe("useIndexerStatusTracker", () => {
  it("tracks pending, result counts, completion, failure, and summary reconciliation", () => {
    const { result } = renderHook(() => useIndexerStatusTracker());

    act(() => {
      result.current.initStreamStatuses(["1337x", "yts", "rarbg"], false);
    });
    expect(result.current.indexerStatuses["1337x"]?.status).toBe("pending");
    expect(result.current.indexerStatuses["yts"]?.status).toBe("pending");

    act(() => {
      result.current.recordResultIndexer("1337x");
      result.current.recordResultIndexer("1337x");
      result.current.markIndexerComplete("1337x");
      result.current.markIndexerComplete("yts");
      result.current.markIndexerFailed("rarbg", "Timeout");
    });

    expect(result.current.indexerStatuses["1337x"]).toEqual({
      indexerId: "1337x",
      status: "complete",
      resultCount: 2,
    });
    expect(result.current.indexerStatuses["yts"]).toEqual({
      indexerId: "yts",
      status: "empty",
      resultCount: 0,
    });
    expect(result.current.indexerStatuses["rarbg"]).toEqual({
      indexerId: "rarbg",
      status: "failed",
      resultCount: 0,
      error: "Timeout",
    });

    // Retry merges with existing statuses
    act(() => {
      result.current.initStreamStatuses(["rarbg"], true);
    });
    expect(result.current.indexerStatuses["1337x"]?.status).toBe("complete");
    expect(result.current.indexerStatuses["rarbg"]?.status).toBe("pending");

    // Reconcile pending on cancel
    act(() => {
      result.current.reconcilePendingStatuses("cancelled");
    });
    expect(result.current.indexerStatuses["rarbg"]?.status).toBe("cancelled");

    // Reset clears all statuses
    act(() => {
      result.current.resetStatuses();
    });
    expect(result.current.indexerStatuses).toEqual({});
  });
});
