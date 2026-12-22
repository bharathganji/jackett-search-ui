import { useCallback, useEffect, useRef, useState } from "react";

import type {
  SavedSearchCheckBatchEntry,
  SavedSearchCheckOutcome,
} from "@/hooks/useSavedSearches";
import type { SavedSearchRecipe } from "@/lib/savedSearchNormalizer";

export type RecordSavedSearchCheckFn = (
  id: string,
  outcome: SavedSearchCheckOutcome
) => void;

export type RecordSavedSearchChecksBatchFn = (
  entries: readonly SavedSearchCheckBatchEntry[]
) => void;

export function useWatchlistBatchRunner(
  onRecordCheck?: RecordSavedSearchCheckFn,
  onRecordChecksBatch?: RecordSavedSearchChecksBatchFn
) {
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(0);
  const [total, setTotal] = useState(0);
  const [errorsById, setErrorsById] = useState<Record<string, string>>({});
  const controllerRef = useRef<AbortController | null>(null);
  const pendingEntriesRef = useRef<SavedSearchCheckBatchEntry[]>([]);
  const onRecordCheckRef = useRef(onRecordCheck);
  onRecordCheckRef.current = onRecordCheck;
  const onRecordChecksBatchRef = useRef(onRecordChecksBatch);
  onRecordChecksBatchRef.current = onRecordChecksBatch;

  const flushPending = useCallback(() => {
    const pending = pendingEntriesRef.current;
    if (pending.length === 0) return;
    pendingEntriesRef.current = [];
    if (onRecordChecksBatchRef.current) {
      onRecordChecksBatchRef.current(pending);
      return;
    }
    const recordSingle = onRecordCheckRef.current;
    if (recordSingle) {
      for (const entry of pending) {
        recordSingle(entry.id, entry.outcome);
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
      flushPending();
    };
  }, [flushPending]);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    flushPending();
    setRunning(false);
  }, [flushPending]);

  const runBatch = useCallback(
    async (recipes: readonly SavedSearchRecipe[]) => {
      if (recipes.length === 0) return;
      controllerRef.current?.abort();
      flushPending();
      const controller = new AbortController();
      controllerRef.current = controller;

      setRunning(true);
      setCompleted(0);
      setTotal(recipes.length);
      setErrorsById((prev) => {
        const next = { ...prev };
        for (const r of recipes) delete next[r.id];
        return next;
      });

      try {
        const { MAX_WATCHLIST_CONCURRENCY, runWatchlistBatchCheck } =
          await import("@/lib/watchlistBatchRunner");
        if (controller.signal.aborted) return;

        await runWatchlistBatchCheck(recipes, {
          concurrency: MAX_WATCHLIST_CONCURRENCY,
          signal: controller.signal,
          onProgress: (p) => {
            if (!controller.signal.aborted) {
              setCompleted(p.completed);
              setTotal(p.total);
            }
          },
          onRecipeResult: (res) => {
            if (controller.signal.aborted) return;
            if (res.status === "ok") {
              pendingEntriesRef.current.push({
                id: res.recipeId,
                outcome: {
                  status: "ok",
                  unseenCount: res.unseenCount ?? 0,
                },
              });
            } else {
              pendingEntriesRef.current.push({
                id: res.recipeId,
                outcome: {
                  status: "error",
                  ...(res.error ? { error: res.error } : {}),
                },
              });
              setErrorsById((prev) => ({
                ...prev,
                [res.recipeId]: res.error ?? "Check failed",
              }));
            }
          },
        });
      } finally {
        flushPending();
        if (controllerRef.current === controller) {
          controllerRef.current = null;
          setRunning(false);
        }
      }
    },
    [flushPending]
  );

  return {
    running,
    completed,
    total,
    errorsById,
    runBatch,
    cancel,
  };
}
