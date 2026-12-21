import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { useResultsTableOverlayState } from "./useResultsTableOverlayState";

describe("useResultsTableOverlayState", () => {
  it("tracks copied action, shortcuts modal, and inspected result", () => {
    const onCopy = vi.fn();
    let scheduledFn: (() => void) | null = null;
    const schedule = vi.fn((_key: string, fn: () => void) => {
      scheduledFn = fn;
    });

    const { result } = renderHook(() =>
      useResultsTableOverlayState({ onCopy, schedule })
    );

    act(() => {
      result.current.handleRowCopy("magnet", "magnet:?xt=urn:btih:abc", "r1");
    });
    expect(onCopy).toHaveBeenCalledWith("magnet", "magnet:?xt=urn:btih:abc");
    expect(result.current.copiedAction).toEqual({ id: "r1", type: "magnet" });

    act(() => {
      scheduledFn?.();
    });
    expect(result.current.copiedAction).toBeNull();

    const btn = document.createElement("button");
    const sample = { Title: "Show.S01E01" } as JackettSearchResult;
    act(() => {
      result.current.handleOpenShortcuts(btn);
      result.current.handleInspectDetails(sample, btn);
    });
    expect(result.current.showShortcutsModal).toBe(true);
    expect(result.current.shortcutsRestoreEl).toBe(btn);
    expect(result.current.inspectedResult).toBe(sample);
    expect(result.current.drawerRestoreEl).toBe(btn);
  });
});
