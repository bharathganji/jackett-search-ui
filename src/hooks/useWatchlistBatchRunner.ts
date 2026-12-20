import { useCallback, useEffect, useRef, useState } from "react";

import type { SavedSearchRecipe } from "@/lib/savedSearchNormalizer";

export type RecordSavedSearchCheckFn = (
  id: string,
  outcome:
    | { status: "ok"; unseenCount: number; checkedAt?: number }
    | { status: "error"; checkedAt?: number }
) => void;

export function useWatchlistBatchRunner(
  onRecordCheck?: RecordSavedSearchCheckFn
) {
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(0);
  const [total, setTotal] = useState(0);
  const [errorsById, setErrorsById] = useState<Record<string, string>>({});
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, []);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setRunning(false);
  }, []);

  const runBatch = useCallback(
    async (recipes: readonly SavedSearchRecipe[]) => {
      if (recipes.length === 0) return;
      controllerRef.current?.abort();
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
              onRecordCheck?.(res.recipeId, {
                status: "ok",
                unseenCount: res.unseenCount ?? 0,
              });
            } else {
              onRecordCheck?.(res.recipeId, { status: "error" });
              setErrorsById((prev) => ({
                ...prev,
                [res.recipeId]: res.error ?? "Check failed",
              }));
            }
          },
        });
      } finally {
        if (controllerRef.current === controller) {
          controllerRef.current = null;
          setRunning(false);
        }
      }
    },
    [onRecordCheck]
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
