import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useWatchlistAutoPolling } from "@/hooks/useWatchlistAutoPolling";
import type { SavedSearchRecipe } from "@/lib/savedSearchCore";
import { createDefaultUrlSearchState } from "@/lib/urlSearchStateDefaults";
import {
  WATCHLIST_AUTO_CHECK_INTERVAL_KEY,
  WATCHLIST_BROWSER_ALERTS_KEY,
} from "@/lib/watchlistPollingPrefs";

const mockRunWatchlistBatchCheck = vi.fn();

vi.mock("@/lib/watchlistBatchRunner", () => ({
  MAX_WATCHLIST_CONCURRENCY: 2,
  runWatchlistBatchCheck: (...args: unknown[]) =>
    mockRunWatchlistBatchCheck(...args),
}));

function makeRecipe(
  id: string,
  overrides: Partial<SavedSearchRecipe> = {}
): SavedSearchRecipe {
  return {
    id,
    name: `Recipe ${id}`,
    state: { ...createDefaultUrlSearchState(), q: "ubuntu" },
    createdAt: 1000,
    ...overrides,
  };
}

describe("useWatchlistAutoPolling", () => {
  const originalNotification = window.Notification;
  const originalHidden = Object.getOwnPropertyDescriptor(document, "hidden");
  const originalVisibilityState = Object.getOwnPropertyDescriptor(
    document,
    "visibilityState"
  );

  const setDocumentHidden = (hidden: boolean) => {
    Object.defineProperty(document, "hidden", {
      value: hidden,
      configurable: true,
    });
    Object.defineProperty(document, "visibilityState", {
      value: hidden ? "hidden" : "visible",
      configurable: true,
    });
  };

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    mockRunWatchlistBatchCheck.mockReset();
    setDocumentHidden(false);
  });

  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(window, "Notification", {
      value: originalNotification,
      configurable: true,
      writable: true,
    });
    if (originalHidden) {
      Object.defineProperty(document, "hidden", originalHidden);
    }
    if (originalVisibilityState) {
      Object.defineProperty(
        document,
        "visibilityState",
        originalVisibilityState
      );
    }
  });

  it("defaults to off and does not schedule checks", async () => {
    const recipes = [makeRecipe("1")];
    renderHook(() =>
      useWatchlistAutoPolling({
        savedSearches: recipes,
        isIncognito: false,
      })
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
    });

    expect(mockRunWatchlistBatchCheck).not.toHaveBeenCalled();
  });

  it("runs eligible recipes on interval and skips autoCheck: false recipes", async () => {
    localStorage.setItem(
      WATCHLIST_AUTO_CHECK_INTERVAL_KEY,
      JSON.stringify("15m")
    );
    mockRunWatchlistBatchCheck.mockImplementation(
      async (
        recipes: SavedSearchRecipe[],
        opts: { onRecipeResult?: (res: unknown) => void }
      ) => {
        for (const r of recipes) {
          opts.onRecipeResult?.({
            recipeId: r.id,
            status: "ok",
            unseenCount: 2,
          });
        }
      }
    );

    const onRecordChecksBatch = vi.fn();
    const recipes = [makeRecipe("1"), makeRecipe("2", { autoCheck: false })];

    renderHook(() =>
      useWatchlistAutoPolling({
        savedSearches: recipes,
        isIncognito: false,
        onRecordChecksBatch,
      })
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15 * 60 * 1000);
    });

    expect(mockRunWatchlistBatchCheck).toHaveBeenCalledTimes(1);
    const checkedRecipes = mockRunWatchlistBatchCheck.mock
      .calls[0]?.[0] as SavedSearchRecipe[];
    expect(checkedRecipes.map((r) => r.id)).toEqual(["1"]);
    expect(onRecordChecksBatch).toHaveBeenCalledWith([
      { id: "1", outcome: { status: "ok", unseenCount: 2 } },
    ]);
  });

  it("pauses when hidden and executes catch-up batch on return to visible", async () => {
    localStorage.setItem(
      WATCHLIST_AUTO_CHECK_INTERVAL_KEY,
      JSON.stringify("15m")
    );
    mockRunWatchlistBatchCheck.mockResolvedValue(undefined);
    const recipes = [makeRecipe("1")];

    renderHook(() =>
      useWatchlistAutoPolling({
        savedSearches: recipes,
        isIncognito: false,
      })
    );

    setDocumentHidden(true);
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await vi.advanceTimersByTimeAsync(20 * 60 * 1000);
    });
    expect(mockRunWatchlistBatchCheck).not.toHaveBeenCalled();

    setDocumentHidden(false);
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
    });
    expect(mockRunWatchlistBatchCheck).toHaveBeenCalledTimes(1);
  });

  it("skips scheduled polling while incognito mode is active", async () => {
    localStorage.setItem(
      WATCHLIST_AUTO_CHECK_INTERVAL_KEY,
      JSON.stringify("15m")
    );
    const recipes = [makeRecipe("1")];

    renderHook(() =>
      useWatchlistAutoPolling({
        savedSearches: recipes,
        isIncognito: true,
      })
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(30 * 60 * 1000);
    });
    expect(mockRunWatchlistBatchCheck).not.toHaveBeenCalled();
  });

  it("requests Notification permission only on explicit toggle click and emits one digest alert", async () => {
    const ctor = vi.fn();
    const requestPermission = vi.fn().mockResolvedValue("granted");
    class MockNotification {
      static permission: NotificationPermission = "default";
      static requestPermission = requestPermission;
      constructor(title: string, options?: NotificationOptions) {
        ctor(title, options);
      }
    }
    Object.defineProperty(window, "Notification", {
      value: MockNotification,
      configurable: true,
      writable: true,
    });

    localStorage.setItem(
      WATCHLIST_AUTO_CHECK_INTERVAL_KEY,
      JSON.stringify("15m")
    );
    mockRunWatchlistBatchCheck.mockImplementation(
      async (
        recipes: SavedSearchRecipe[],
        opts: { onRecipeResult?: (res: unknown) => void }
      ) => {
        for (const r of recipes) {
          opts.onRecipeResult?.({
            recipeId: r.id,
            status: "ok",
            unseenCount: 3,
          });
        }
      }
    );

    const recipes = [makeRecipe("1", { lastUnseenCount: 1 })];
    const { result } = renderHook(() =>
      useWatchlistAutoPolling({
        savedSearches: recipes,
        isIncognito: false,
      })
    );

    // Must not request permission on mount
    expect(requestPermission).not.toHaveBeenCalled();

    MockNotification.permission = "default";
    await act(async () => {
      await result.current.toggleBrowserAlerts();
    });
    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(result.current.browserAlertsEnabled).toBe(true);
    expect(localStorage.getItem(WATCHLIST_BROWSER_ALERTS_KEY)).toBe("true");

    MockNotification.permission = "granted";
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15 * 60 * 1000);
    });

    expect(ctor).toHaveBeenCalledTimes(1);
    expect(ctor).toHaveBeenCalledWith("2 new watchlist releases", {
      body: "Found new matches in 1 saved search.",
      tag: "jackett-watchlist-digest",
    });
  });
});
