// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

import type { SavedSearchRecipe } from "@/lib/savedSearchCore";
import { createDefaultUrlSearchState } from "@/lib/urlSearchStateDefaults";
import {
  getAutoCheckEligibleRecipes,
  getBrowserNotificationState,
  getWatchlistIntervalMs,
  sanitizeWatchlistBrowserAlerts,
  sanitizeWatchlistInterval,
  sendWatchlistDigestNotification,
} from "@/lib/watchlistPollingPrefs";

function makeRecipe(id: string, autoCheck?: boolean): SavedSearchRecipe {
  return {
    id,
    name: `Recipe ${id}`,
    state: { ...createDefaultUrlSearchState(), q: "ubuntu" },
    createdAt: 1000,
    ...(autoCheck !== undefined ? { autoCheck } : {}),
  };
}

describe("watchlistPollingPrefs", () => {
  const originalNotification = window.Notification;

  afterEach(() => {
    Object.defineProperty(window, "Notification", {
      value: originalNotification,
      configurable: true,
      writable: true,
    });
  });

  it("sanitizes watchlist interval values", () => {
    expect(sanitizeWatchlistInterval("off")).toBe("off");
    expect(sanitizeWatchlistInterval("15m")).toBe("15m");
    expect(sanitizeWatchlistInterval("30m")).toBe("30m");
    expect(sanitizeWatchlistInterval("1h")).toBe("1h");
    expect(sanitizeWatchlistInterval("4h")).toBe("4h");
    expect(sanitizeWatchlistInterval("5m")).toBe("off");
    expect(sanitizeWatchlistInterval(null)).toBe("off");
    expect(sanitizeWatchlistInterval(42)).toBe("off");
  });

  it("sanitizes browser alerts boolean", () => {
    expect(sanitizeWatchlistBrowserAlerts(true)).toBe(true);
    expect(sanitizeWatchlistBrowserAlerts(false)).toBe(false);
    expect(sanitizeWatchlistBrowserAlerts("true")).toBe(false);
  });

  it("maps interval strings to milliseconds", () => {
    expect(getWatchlistIntervalMs("off")).toBeNull();
    expect(getWatchlistIntervalMs("15m")).toBe(15 * 60 * 1000);
    expect(getWatchlistIntervalMs("30m")).toBe(30 * 60 * 1000);
    expect(getWatchlistIntervalMs("1h")).toBe(60 * 60 * 1000);
    expect(getWatchlistIntervalMs("4h")).toBe(4 * 60 * 60 * 1000);
  });

  it("filters recipes with autoCheck !== false", () => {
    const recipes = [
      makeRecipe("1"),
      makeRecipe("2", true),
      makeRecipe("3", false),
    ];
    expect(getAutoCheckEligibleRecipes(recipes).map((r) => r.id)).toEqual([
      "1",
      "2",
    ]);
  });

  it("reports unsupported when Notification API is unavailable", () => {
    Object.defineProperty(window, "Notification", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    expect(getBrowserNotificationState()).toBe("unsupported");
    expect(sendWatchlistDigestNotification(3, 1)).toBe(false);
  });

  it("sends one digest notification when permission is granted and delta > 0", () => {
    const ctor = vi.fn();
    class MockNotification {
      static permission: NotificationPermission = "granted";
      constructor(title: string, options?: NotificationOptions) {
        ctor(title, options);
      }
    }
    Object.defineProperty(window, "Notification", {
      value: MockNotification,
      configurable: true,
      writable: true,
    });

    expect(getBrowserNotificationState()).toBe("granted");
    expect(sendWatchlistDigestNotification(0, 1)).toBe(false);
    expect(sendWatchlistDigestNotification(1, 1)).toBe(true);
    expect(ctor).toHaveBeenCalledWith("1 new watchlist release", {
      body: "Found new matches in 1 saved search.",
      tag: "jackett-watchlist-digest",
    });

    expect(sendWatchlistDigestNotification(5, 2)).toBe(true);
    expect(ctor).toHaveBeenCalledWith("5 new watchlist releases", {
      body: "Found new matches across 2 saved searches.",
      tag: "jackett-watchlist-digest",
    });
  });

  it("swallows notification constructor errors gracefully", () => {
    class ThrowingNotification {
      static permission: NotificationPermission = "granted";
      constructor() {
        throw new Error("Blocked");
      }
    }
    Object.defineProperty(window, "Notification", {
      value: ThrowingNotification,
      configurable: true,
      writable: true,
    });

    expect(sendWatchlistDigestNotification(2, 1)).toBe(false);
  });
});
