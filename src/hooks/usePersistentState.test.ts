import { StrictMode } from "react";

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

  it("synchronizes two useRecentSearches instances under StrictMode with a single storage write and zero console errors", () => {
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const hookA = renderHook(() => useRecentSearches(), {
      wrapper: StrictMode,
    });
    const hookB = renderHook(() => useRecentSearches(), {
      wrapper: StrictMode,
    });

    setItemSpy.mockClear();

    act(() => {
      hookA.result.current.addToRecentSearches("Debian");
    });

    expect(hookA.result.current.recentSearches).toEqual(["Debian"]);
    expect(hookB.result.current.recentSearches).toEqual(["Debian"]);
    expect(setItemSpy).toHaveBeenCalledTimes(1);
    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();

    setItemSpy.mockRestore();
    errorSpy.mockRestore();
    warnSpy.mockRestore();
  });

  it("caches parsed snapshots across re-renders and re-reads storage after full unmount/remount", () => {
    localStorage.setItem("cached-key", JSON.stringify(["alpha", "beta"]));
    const getItemSpy = vi.spyOn(Storage.prototype, "getItem");

    const { result, rerender, unmount } = renderHook(() =>
      usePersistentState<string[]>("cached-key", [])
    );

    expect(result.current[0]).toEqual(["alpha", "beta"]);
    const initialReads = getItemSpy.mock.calls.filter(
      ([k]) => k === "cached-key"
    ).length;
    expect(initialReads).toBe(1);

    // Re-rendering while subscribed should NOT re-read localStorage
    rerender();
    rerender();
    const afterRerenderReads = getItemSpy.mock.calls.filter(
      ([k]) => k === "cached-key"
    ).length;
    expect(afterRerenderReads).toBe(1);

    // After unmounting all subscribers, an external mutation is picked up on remount
    unmount();
    localStorage.setItem("cached-key", JSON.stringify(["gamma"]));

    const remounted = renderHook(() =>
      usePersistentState<string[]>("cached-key", [])
    );
    expect(remounted.result.current[0]).toEqual(["gamma"]);

    getItemSpy.mockRestore();
  });
});
