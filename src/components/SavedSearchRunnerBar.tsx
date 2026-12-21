import { useEffect, useRef, useState } from "react";

import { Loader2, RefreshCw, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { LiveStatusRegion } from "@/components/ui/live-status-region";

export interface SavedSearchRunnerBarProps {
  visibleCount: number;
  selectedCollection: string | null;
  selectedTag: string | null;
  hasSearchText: boolean;
  running: boolean;
  completed: number;
  total: number;
  onRunBatch: () => void;
  onCancel: () => void;
}

export function SavedSearchRunnerBar({
  visibleCount,
  selectedCollection,
  selectedTag,
  hasSearchText,
  running,
  completed,
  total,
  onRunBatch,
  onCancel,
}: SavedSearchRunnerBarProps) {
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
    : selectedTag || hasSearchText
      ? `Check filtered (${visibleCount})`
      : `Check all (${visibleCount})`;

  const liveMessage = running
    ? `Watchlist check progress: ${completed} of ${total} completed.`
    : completionMessage;

  return (
    <>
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
    </>
  );
}
