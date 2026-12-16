import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { usePersistentState } from "./usePersistentState";
import { useRecentSearches } from "./useRecentSearches";

describe("usePersistentState", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("supports functional updates without stale closures", () => {
    const { result } = renderHook(() =>
      usePersistentState<number>("counter-key", 0)
    );

    act(() => {
      result.current[1]((prev) => prev + 1);
      result.current[1]((prev) => prev + 1);
      result.current[1]((prev) => prev + 1);
    });

    expect(result.current[0]).toBe(3);
    expect(localStorage.getItem("counter-key")).toBe("3");
  });

  it("synchronizes state across separate hook instances in the same tab", () => {
    const hookA = renderHook(() => useRecentSearches());
    const hookB = renderHook(() => useRecentSearches());

    act(() => {
      hookA.result.current.addToRecentSearches("Ubuntu");
    });

    expect(hookA.result.current.recentSearches).toEqual(["Ubuntu"]);
    expect(hookB.result.current.recentSearches).toEqual(["Ubuntu"]);

    act(() => {
      hookB.result.current.removeFromRecentSearches("Ubuntu");
    });

    expect(hookA.result.current.recentSearches).toEqual([]);
    expect(hookB.result.current.recentSearches).toEqual([]);
  });

  it("synchronizes on browser storage events from other tabs", () => {
    const { result } = renderHook(() =>
      usePersistentState<string[]>("sync-key", [])
    );

    act(() => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: "sync-key",
          newValue: JSON.stringify(["Batman"]),
          storageArea: localStorage,
        })
      );
    });

    expect(result.current[0]).toEqual(["Batman"]);
  });

  it("does not throw when storage.setItem fails", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const brokenStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    } as unknown as Storage;

    const { result } = renderHook(() =>
      usePersistentState("broken-key", "init", brokenStorage)
    );

    act(() => {
      result.current[1]("updated");
    });

    expect(result.current[0]).toBe("updated");
    warnSpy.mockRestore();
  });
});
