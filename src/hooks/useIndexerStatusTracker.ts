import { useCallback, useRef, useState } from "react";

import {
  buildCachedIndexerStatuses,
  extractFailedEntries,
} from "../lib/sseSearchHelpers";
import type {
  IndexerSearchStatus,
  JackettSearchResult,
  SearchCompleteSummary,
} from "../types/search";

export function useIndexerStatusTracker() {
  const indexerResultCountsRef = useRef<Map<string, number>>(new Map());
  const trackedIndexerIdsRef = useRef<Set<string>>(new Set());
  const [indexerStatuses, setIndexerStatuses] = useState<
    Record<string, IndexerSearchStatus>
  >({});

  const initStreamStatuses = useCallback(
    (initialIds: string[], mergeWithExisting: boolean) => {
      if (!mergeWithExisting) {
        indexerResultCountsRef.current.clear();
        trackedIndexerIdsRef.current.clear();
      }
      for (const id of initialIds) {
        indexerResultCountsRef.current.set(id, 0);
        trackedIndexerIdsRef.current.add(id);
      }
      setIndexerStatuses((prev) => {
        const next: Record<string, IndexerSearchStatus> = mergeWithExisting
          ? { ...prev }
          : {};
        for (const id of initialIds) {
          next[id] = {
            indexerId: id,
            status: "pending",
            resultCount: 0,
          };
        }
        return next;
      });
    },
    []
  );

  const backfillPendingIndexers = useCallback((discoveredIds: string[]) => {
    const missingIds: string[] = [];
    for (const id of discoveredIds) {
      if (!trackedIndexerIdsRef.current.has(id)) {
        trackedIndexerIdsRef.current.add(id);
        missingIds.push(id);
      }
    }
    if (missingIds.length === 0) return;
    setIndexerStatuses((prev) => {
      let changed = false;
      const next: Record<string, IndexerSearchStatus> = { ...prev };
      for (const id of missingIds) {
        if (!next[id]) {
          changed = true;
          next[id] = {
            indexerId: id,
            status: "pending",
            resultCount: 0,
          };
        }
      }
      return changed ? next : prev;
    });
  }, []);

  const recordResultIndexer = useCallback((indexerId: string) => {
    const nextCount = (indexerResultCountsRef.current.get(indexerId) ?? 0) + 1;
    indexerResultCountsRef.current.set(indexerId, nextCount);

    if (!trackedIndexerIdsRef.current.has(indexerId)) {
      trackedIndexerIdsRef.current.add(indexerId);
      setIndexerStatuses((prev) => {
        const existing = prev[indexerId];
        return {
          ...prev,
          [indexerId]: {
            indexerId,
            status: existing?.status === "complete" ? "complete" : "pending",
            resultCount: nextCount,
          },
        };
      });
    }
  }, []);

  const markIndexerComplete = useCallback((indexerId: string) => {
    trackedIndexerIdsRef.current.add(indexerId);
    const refCount = indexerResultCountsRef.current.get(indexerId);
    setIndexerStatuses((prev) => {
      const existing = prev[indexerId];
      const count = refCount ?? existing?.resultCount ?? 0;
      return {
        ...prev,
        [indexerId]: {
          indexerId,
          status: count > 0 ? "complete" : "empty",
          resultCount: count,
        },
      };
    });
  }, []);

  const markIndexerFailed = useCallback(
    (indexerId: string, errorMessage: string) => {
      trackedIndexerIdsRef.current.add(indexerId);
      const refCount = indexerResultCountsRef.current.get(indexerId);
      setIndexerStatuses((prev) => {
        const existing = prev[indexerId];
        return {
          ...prev,
          [indexerId]: {
            indexerId,
            status: "failed",
            resultCount: refCount ?? existing?.resultCount ?? 0,
            error: errorMessage,
          },
        };
      });
    },
    []
  );

  const reconcilePendingStatuses = useCallback(
    (targetStatus: "failed" | "cancelled", errorReason?: string) => {
      const counts = new Map(indexerResultCountsRef.current);
      setIndexerStatuses((prev) => {
        let changed = false;
        const next: Record<string, IndexerSearchStatus> = {};
        for (const [id, entry] of Object.entries(prev)) {
          if (entry.status === "pending") {
            changed = true;
            const flushedCount = counts.get(id) ?? entry.resultCount;
            next[id] =
              targetStatus === "failed" && errorReason
                ? {
                    indexerId: id,
                    status: targetStatus,
                    resultCount: flushedCount,
                    error: errorReason,
                  }
                : {
                    indexerId: id,
                    status: targetStatus,
                    resultCount: flushedCount,
                  };
          } else {
            next[id] = entry;
          }
        }
        return changed ? next : prev;
      });
    },
    []
  );

  const applySearchCompleteSummary = useCallback(
    (
      summary: SearchCompleteSummary | null,
      scopedTargetIds: Set<string> | null
    ) => {
      const summaryFailedEntries = summary ? extractFailedEntries(summary) : [];
      const counts = new Map(indexerResultCountsRef.current);

      setIndexerStatuses((prev) => {
        const next: Record<string, IndexerSearchStatus> = { ...prev };

        if (summary?.completed) {
          for (const id of summary.completed) {
            const existing = next[id];
            const count = counts.get(id) ?? existing?.resultCount ?? 0;
            next[id] = {
              indexerId: id,
              status: count > 0 ? "complete" : "empty",
              resultCount: count,
            };
          }
        }

        if (summary) {
          for (const entry of summaryFailedEntries) {
            const existing = next[entry.indexerId];
            next[entry.indexerId] = {
              indexerId: entry.indexerId,
              status: "failed",
              resultCount:
                counts.get(entry.indexerId) ?? existing?.resultCount ?? 0,
              error:
                entry.error ?? existing?.error ?? "Indexer failed to respond",
            };
          }

          if (summary.indexer && summary.status) {
            const existing = next[summary.indexer];
            const count =
              counts.get(summary.indexer) ??
              existing?.resultCount ??
              summary.results_count ??
              0;
            if (summary.status === "failed" || summary.status === "error") {
              next[summary.indexer] = {
                indexerId: summary.indexer,
                status: "failed",
                resultCount: count,
                error:
                  summary.message ?? existing?.error ?? "Indexer search failed",
              };
            } else {
              next[summary.indexer] = {
                indexerId: summary.indexer,
                status: count > 0 ? "complete" : "empty",
                resultCount: count,
              };
            }
          }
        }

        // Reconcile any still-pending indexers within this stream's scope as finished
        for (const [id, entry] of Object.entries(next)) {
          if (
            entry.status === "pending" &&
            (scopedTargetIds === null || scopedTargetIds.has(id))
          ) {
            const count = counts.get(id) ?? entry.resultCount;
            next[id] = {
              indexerId: id,
              status: count > 0 ? "complete" : "empty",
              resultCount: count,
            };
          }
        }

        return next;
      });
    },
    []
  );

  const seedCachedStatuses = useCallback(
    (cachedResults: JackettSearchResult[]) => {
      const { statuses, counts } = buildCachedIndexerStatuses(cachedResults);
      indexerResultCountsRef.current = counts;
      trackedIndexerIdsRef.current = new Set(counts.keys());
      setIndexerStatuses(statuses);
    },
    []
  );

  const clearTrackedRefs = useCallback(() => {
    indexerResultCountsRef.current.clear();
    trackedIndexerIdsRef.current.clear();
  }, []);

  const resetStatuses = useCallback(() => {
    clearTrackedRefs();
    setIndexerStatuses({});
  }, [clearTrackedRefs]);

  return {
    indexerStatuses,
    initStreamStatuses,
    backfillPendingIndexers,
    recordResultIndexer,
    markIndexerComplete,
    markIndexerFailed,
    reconcilePendingStatuses,
    applySearchCompleteSummary,
    seedCachedStatuses,
    clearTrackedRefs,
    resetStatuses,
  };
}
