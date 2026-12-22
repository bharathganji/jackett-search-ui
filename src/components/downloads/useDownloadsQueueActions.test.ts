import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useDownloadsQueueActions } from "./useDownloadsQueueActions";

describe("useDownloadsQueueActions", () => {
  it("delegates single and bulk actions and prunes removed hashes", async () => {
    const onAction = vi.fn().mockResolvedValue(true);
    const onBulkAction = vi.fn().mockResolvedValue(true);
    const clearSelection = vi.fn();
    const pruneRemovedHash = vi.fn();

    const { result } = renderHook(() =>
      useDownloadsQueueActions({
        visibleTorrentsRef: { current: [] },
        closeBtnRef: { current: null },
        activeSelectedHashes: ["aaa", "bbb"],
        clearSelection,
        toggleItemConfirmRemove: vi.fn(),
        cancelItemConfirmRemove: vi.fn(),
        pruneRemovedHash,
        onAction,
        onBulkAction,
      })
    );

    act(() => {
      result.current.handleTogglePauseResume("aaa", true);
      result.current.handleRecheck("aaa");
    });

    expect(onAction).toHaveBeenCalledWith("aaa", "resume");
    expect(onAction).toHaveBeenCalledWith("aaa", "recheck");

    await act(async () => {
      await result.current.handleConfirmRemove("aaa", "aaa", true, 0);
    });
    expect(onAction).toHaveBeenCalledWith("aaa", "remove", true);
    expect(pruneRemovedHash).toHaveBeenCalledWith("aaa");

    await act(async () => {
      await result.current.handleBulkAction("remove", false);
    });
    expect(onBulkAction).toHaveBeenCalledWith(["aaa", "bbb"], "remove", false);
    expect(clearSelection).toHaveBeenCalledTimes(1);
  });
});
