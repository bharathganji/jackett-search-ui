import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useLocalStorage } from "@/hooks/usePersistentState";
import {
  type RecordSavedSearchCheckFn,
  type RecordSavedSearchChecksBatchFn,
  type WatchlistBatchRunSummary,
  useWatchlistBatchRunner,
} from "@/hooks/useWatchlistBatchRunner";
import type { SavedSearchRecipe } from "@/lib/savedSearchCore";
import {
  type BrowserNotificationState,
  WATCHLIST_AUTO_CHECK_INTERVAL_KEY,
  WATCHLIST_BROWSER_ALERTS_KEY,
  type WatchlistAutoCheckInterval,
  getAutoCheckEligibleRecipes,
  getBrowserNotificationState,
  getWatchlistIntervalMs,
  sanitizeWatchlistBrowserAlerts,
  sanitizeWatchlistInterval,
  sendWatchlistDigestNotification,
} from "@/lib/watchlistPollingPrefs";

export interface WatchlistControllerState {
  running: boolean;
  completed: number;
  total: number;
  errorsById: Record<string, string>;
  runBatch: (
    recipes: readonly SavedSearchRecipe[]
  ) => Promise<WatchlistBatchRunSummary | null>;
  cancel: () => void;
  autoCheckInterval: WatchlistAutoCheckInterval;
  setAutoCheckInterval: (interval: WatchlistAutoCheckInterval) => void;
  browserAlertsEnabled: boolean;
  notificationPermission: BrowserNotificationState;
  toggleBrowserAlerts: () => Promise<void>;
  isIncognito: boolean;
}

export interface UseWatchlistAutoPollingOptions {
  savedSearches: readonly SavedSearchRecipe[];
  isIncognito: boolean;
  onRecordCheck?: RecordSavedSearchCheckFn | undefined;
  onRecordChecksBatch?: RecordSavedSearchChecksBatchFn | undefined;
}

export function useWatchlistAutoPolling({
  savedSearches,
  isIncognito,
  onRecordCheck,
  onRecordChecksBatch,
}: UseWatchlistAutoPollingOptions): WatchlistControllerState {
  const runner = useWatchlistBatchRunner(onRecordCheck, onRecordChecksBatch);
  const [autoCheckInterval, setAutoCheckIntervalRaw] =
    useLocalStorage<WatchlistAutoCheckInterval>(
      WATCHLIST_AUTO_CHECK_INTERVAL_KEY,
      "off",
      { sanitize: sanitizeWatchlistInterval }
    );
  const [browserAlertsEnabled, setBrowserAlertsEnabled] =
    useLocalStorage<boolean>(WATCHLIST_BROWSER_ALERTS_KEY, false, {
      sanitize: sanitizeWatchlistBrowserAlerts,
    });
  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationState>(() => getBrowserNotificationState());

  const savedSearchesRef = useRef(savedSearches);
  savedSearchesRef.current = savedSearches;
  const isIncognitoRef = useRef(isIncognito);
  isIncognitoRef.current = isIncognito;
  const runningRef = useRef(runner.running);
  runningRef.current = runner.running;
  const browserAlertsRef = useRef(browserAlertsEnabled);
  browserAlertsRef.current = browserAlertsEnabled;
  const scheduledInFlightRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCycleAtRef = useRef<number>(Date.now());

  const setAutoCheckInterval = useCallback(
    (interval: WatchlistAutoCheckInterval) => {
      setAutoCheckIntervalRaw(sanitizeWatchlistInterval(interval));
    },
    [setAutoCheckIntervalRaw]
  );

  const toggleBrowserAlerts = useCallback(async () => {
    if (browserAlertsRef.current) {
      setBrowserAlertsEnabled(false);
      return;
    }

    const state = getBrowserNotificationState();
    setNotificationPermission(state);
    if (state === "unsupported" || state === "denied") {
      setBrowserAlertsEnabled(false);
      return;
    }
    if (state === "granted") {
      setBrowserAlertsEnabled(true);
      return;
    }

    try {
      const result = await window.Notification.requestPermission();
      const nextState: BrowserNotificationState =
        result === "granted" || result === "denied" || result === "default"
          ? result
          : "unsupported";
      setNotificationPermission(nextState);
      setBrowserAlertsEnabled(nextState === "granted");
    } catch {
      setNotificationPermission("denied");
      setBrowserAlertsEnabled(false);
    }
  }, [setBrowserAlertsEnabled]);

  const { runBatch } = runner;

  useEffect(() => {
    const intervalMs = getWatchlistIntervalMs(autoCheckInterval);

    const clearTimer = () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    if (intervalMs === null || isIncognito) {
      clearTimer();
      return;
    }

    lastCycleAtRef.current = Date.now();
    let disposed = false;

    const isPageVisible = () =>
      typeof document === "undefined" ||
      (!document.hidden && document.visibilityState !== "hidden");

    const scheduleNext = (delayMs: number) => {
      clearTimer();
      if (disposed || !isPageVisible() || isIncognitoRef.current) return;
      timerRef.current = setTimeout(
        () => {
          timerRef.current = null;
          void runScheduledCycle();
        },
        Math.max(0, delayMs)
      );
    };

    const runScheduledCycle = async () => {
      if (disposed || !isPageVisible() || isIncognitoRef.current) return;
      if (runningRef.current || scheduledInFlightRef.current) {
        scheduleNext(intervalMs);
        return;
      }

      const eligible = getAutoCheckEligibleRecipes(savedSearchesRef.current);
      if (eligible.length === 0) {
        lastCycleAtRef.current = Date.now();
        scheduleNext(intervalMs);
        return;
      }

      scheduledInFlightRef.current = true;
      try {
        const summary = await runBatch(eligible);
        lastCycleAtRef.current = Date.now();
        if (
          !disposed &&
          summary &&
          summary.newUnseenDelta > 0 &&
          browserAlertsRef.current
        ) {
          sendWatchlistDigestNotification(
            summary.newUnseenDelta,
            summary.matchedRecipes
          );
        }
      } finally {
        scheduledInFlightRef.current = false;
        if (!disposed) {
          scheduleNext(intervalMs);
        }
      }
    };

    const handleVisibilityChange = () => {
      if (disposed) return;
      if (!isPageVisible()) {
        clearTimer();
        return;
      }
      const elapsed = Date.now() - lastCycleAtRef.current;
      if (elapsed >= intervalMs) {
        void runScheduledCycle();
      } else {
        scheduleNext(intervalMs - elapsed);
      }
    };

    if (isPageVisible()) {
      scheduleNext(intervalMs);
    }

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    return () => {
      disposed = true;
      clearTimer();
      if (typeof document !== "undefined") {
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange
        );
      }
    };
  }, [autoCheckInterval, isIncognito, runBatch]);

  return useMemo(
    () => ({
      running: runner.running,
      completed: runner.completed,
      total: runner.total,
      errorsById: runner.errorsById,
      runBatch: runner.runBatch,
      cancel: runner.cancel,
      autoCheckInterval,
      setAutoCheckInterval,
      browserAlertsEnabled,
      notificationPermission,
      toggleBrowserAlerts,
      isIncognito,
    }),
    [
      autoCheckInterval,
      browserAlertsEnabled,
      isIncognito,
      notificationPermission,
      runner.cancel,
      runner.completed,
      runner.errorsById,
      runner.runBatch,
      runner.running,
      runner.total,
      setAutoCheckInterval,
      toggleBrowserAlerts,
    ]
  );
}
