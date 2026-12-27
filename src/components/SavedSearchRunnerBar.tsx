import { useEffect, useId, useRef, useState } from "react";

import { Bell, BellOff, Loader2, RefreshCw, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { LiveStatusRegion } from "@/components/ui/live-status-region";
import {
  type BrowserNotificationState,
  WATCHLIST_AUTO_CHECK_OPTIONS,
  type WatchlistAutoCheckInterval,
} from "@/lib/watchlistPollingPrefs";

export interface SavedSearchRunnerBarProps {
  visibleCount: number;
  selectedCollection: string | null;
  selectedTag: string | null;
  hasSearchText: boolean;
  hasUnseenFilter?: boolean | undefined;
  running: boolean;
  completed: number;
  total: number;
  onRunBatch: () => void;
  onCancel: () => void;
  autoCheckInterval?: WatchlistAutoCheckInterval | undefined;
  onAutoCheckIntervalChange?:
    ((interval: WatchlistAutoCheckInterval) => void) | undefined;
  browserAlertsEnabled?: boolean | undefined;
  notificationPermission?: BrowserNotificationState | undefined;
  onToggleBrowserAlerts?: (() => void) | undefined;
  isIncognito?: boolean | undefined;
}

export function SavedSearchRunnerBar({
  visibleCount,
  selectedCollection,
  selectedTag,
  hasSearchText,
  hasUnseenFilter = false,
  running,
  completed,
  total,
  onRunBatch,
  onCancel,
  autoCheckInterval = "off",
  onAutoCheckIntervalChange,
  browserAlertsEnabled = false,
  notificationPermission = "default",
  onToggleBrowserAlerts,
  isIncognito = false,
}: SavedSearchRunnerBarProps) {
  const intervalSelectId = useId();
  const wasRunningRef = useRef(running);
  const canceledRef = useRef(false);
  const lastTotalRef = useRef(total);
  const [completionMessage, setCompletionMessage] = useState("");

  useEffect(() => {
    if (running) {
      wasRunningRef.current = true;
      lastTotalRef.current = total;
      setCompletionMessage("");
      return;
    }

    if (wasRunningRef.current) {
      wasRunningRef.current = false;
      if (canceledRef.current) {
        canceledRef.current = false;
        setCompletionMessage("Watchlist check cancelled.");
      } else {
        const checkedCount = lastTotalRef.current;
        setCompletionMessage(
          `Finished checking ${checkedCount} saved ${checkedCount === 1 ? "search" : "searches"}.`
        );
      }
    }
  }, [running, total]);

  const handleCancelClick = () => {
    canceledRef.current = true;
    onCancel();
  };

  const handleRunClick = () => {
    canceledRef.current = false;
    setCompletionMessage("");
    onRunBatch();
  };

  const buttonLabel = selectedCollection
    ? `Check ${selectedCollection} (${visibleCount})`
    : selectedTag || hasSearchText || hasUnseenFilter
      ? `Check filtered (${visibleCount})`
      : `Check all (${visibleCount})`;

  const liveMessage = running
    ? `Watchlist check progress: ${completed} of ${total} completed.`
    : completionMessage;

  const alertsUnavailable =
    notificationPermission === "unsupported" ||
    notificationPermission === "denied";
  const alertTitle =
    notificationPermission === "unsupported"
      ? "Browser notifications are not supported in this browser"
      : notificationPermission === "denied"
        ? "Browser notifications are blocked in browser settings"
        : browserAlertsEnabled
          ? "Disable browser alerts for new watchlist matches"
          : "Enable browser alerts for new watchlist matches";

  return (
    <div className="space-y-1.5">
      <LiveStatusRegion srOnly message={liveMessage} />
      {running ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-2.5 py-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground tabular-nums">
            <Loader2
              className="h-3.5 w-3.5 animate-spin text-primary shrink-0"
              aria-hidden="true"
            />
            Checking {completed} of {total}...
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleCancelClick}
            className="h-6 px-2 text-[11px] text-destructive hover:bg-destructive/10"
          >
            <X className="h-3 w-3 mr-1" aria-hidden="true" />
            Cancel
          </Button>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] text-muted-foreground">
            Check for new releases in background
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={visibleCount === 0}
            onClick={handleRunClick}
            className="h-7 px-2.5 text-[11px] gap-1 shrink-0"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            {buttonLabel}
          </Button>
        </div>
      )}

      {onAutoCheckIntervalChange && (
        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 border-t border-border/40 text-[10px]">
          <div className="flex items-center gap-1.5">
            <label
              htmlFor={intervalSelectId}
              className="font-medium text-muted-foreground"
            >
              Auto-check
            </label>
            <select
              id={intervalSelectId}
              aria-label="Auto-check interval"
              value={autoCheckInterval}
              onChange={(e) =>
                onAutoCheckIntervalChange(
                  e.target.value as WatchlistAutoCheckInterval
                )
              }
              className="h-6 rounded-md border border-control-border bg-background px-1.5 text-[10px] font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {WATCHLIST_AUTO_CHECK_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {isIncognito && autoCheckInterval !== "off" && (
              <span className="text-[10px] text-muted-foreground">
                Paused in Incognito
              </span>
            )}
          </div>

          {onToggleBrowserAlerts && (
            <button
              type="button"
              aria-pressed={browserAlertsEnabled && !alertsUnavailable}
              disabled={alertsUnavailable}
              title={alertTitle}
              onClick={onToggleBrowserAlerts}
              className={`inline-flex items-center gap-1 h-6 rounded-full px-2 text-[10px] font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-55 disabled:cursor-not-allowed ${
                browserAlertsEnabled && !alertsUnavailable
                  ? "bg-badge-primary-soft text-badge-primary-soft-foreground border-badge-primary-soft-border"
                  : "bg-background text-muted-foreground border-control-border hover:text-foreground"
              }`}
            >
              {alertsUnavailable ? (
                <BellOff className="h-3 w-3 shrink-0" aria-hidden="true" />
              ) : (
                <Bell className="h-3 w-3 shrink-0" aria-hidden="true" />
              )}
              <span>
                {notificationPermission === "denied"
                  ? "Alerts blocked"
                  : notificationPermission === "unsupported"
                    ? "Alerts N/A"
                    : "Browser alerts"}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
