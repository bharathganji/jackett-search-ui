import type { SavedSearchRecipe } from "@/lib/savedSearchCore";

export const WATCHLIST_AUTO_CHECK_INTERVAL_KEY =
  "jackett-watchlist-auto-check-interval";
export const WATCHLIST_BROWSER_ALERTS_KEY = "jackett-watchlist-browser-alerts";

export type WatchlistAutoCheckInterval = "off" | "15m" | "30m" | "1h" | "4h";

export type BrowserNotificationState =
  "unsupported" | "default" | "granted" | "denied";

export interface WatchlistIntervalOption {
  value: WatchlistAutoCheckInterval;
  label: string;
  ms: number | null;
}

export const WATCHLIST_AUTO_CHECK_OPTIONS: readonly WatchlistIntervalOption[] =
  [
    { value: "off", label: "Off", ms: null },
    { value: "15m", label: "15m", ms: 15 * 60 * 1000 },
    { value: "30m", label: "30m", ms: 30 * 60 * 1000 },
    { value: "1h", label: "1h", ms: 60 * 60 * 1000 },
    { value: "4h", label: "4h", ms: 4 * 60 * 60 * 1000 },
  ];

const INTERVAL_MS_MAP: Record<WatchlistAutoCheckInterval, number | null> = {
  off: null,
  "15m": 15 * 60 * 1000,
  "30m": 30 * 60 * 1000,
  "1h": 60 * 60 * 1000,
  "4h": 4 * 60 * 60 * 1000,
};

export function sanitizeWatchlistInterval(
  raw: unknown
): WatchlistAutoCheckInterval {
  if (typeof raw === "string" && raw in INTERVAL_MS_MAP) {
    return raw as WatchlistAutoCheckInterval;
  }
  return "off";
}

export function sanitizeWatchlistBrowserAlerts(raw: unknown): boolean {
  return raw === true;
}

export function getWatchlistIntervalMs(
  interval: WatchlistAutoCheckInterval
): number | null {
  return INTERVAL_MS_MAP[interval];
}

export function getAutoCheckEligibleRecipes(
  recipes: readonly SavedSearchRecipe[]
): SavedSearchRecipe[] {
  return recipes.filter((recipe) => recipe.autoCheck !== false);
}

export function getBrowserNotificationState(): BrowserNotificationState {
  if (
    typeof window === "undefined" ||
    typeof window.Notification === "undefined"
  ) {
    return "unsupported";
  }
  const perm = window.Notification.permission;
  if (perm === "granted" || perm === "denied" || perm === "default") {
    return perm;
  }
  return "unsupported";
}

export function sendWatchlistDigestNotification(
  newUnseenDelta: number,
  matchedRecipes: number
): boolean {
  if (newUnseenDelta <= 0 || matchedRecipes <= 0) return false;
  if (getBrowserNotificationState() !== "granted") return false;

  const title =
    newUnseenDelta === 1
      ? "1 new watchlist release"
      : `${newUnseenDelta} new watchlist releases`;
  const body =
    matchedRecipes === 1
      ? "Found new matches in 1 saved search."
      : `Found new matches across ${matchedRecipes} saved searches.`;

  try {
    new window.Notification(title, {
      body,
      tag: "jackett-watchlist-digest",
    });
    return true;
  } catch {
    return false;
  }
}
