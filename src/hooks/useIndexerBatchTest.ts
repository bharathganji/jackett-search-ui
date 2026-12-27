import { useCallback, useEffect, useRef, useState } from "react";

import type { InlineTestState } from "@/components/indexers/IndexerCard";
import { useAnnouncer } from "@/hooks/useAnnouncer";
import { FetchTimeoutError, isAbortError } from "@/lib/fetchWithTimeout";
import { testIndexer } from "@/lib/indexerApi";
import {
  type IndexerBatchTestProgress,
  MAX_INDEXER_TEST_CONCURRENCY,
  runIndexerBatchTest,
} from "@/lib/indexerBatchTestRunner";
import type { Indexer, IndexerTestResponse } from "@/types/indexer";

export interface IndexerBatchRunState {
  status: "idle" | "running" | "done" | "cancelled";
  progress: IndexerBatchTestProgress;
}

const INITIAL_BATCH_STATE: IndexerBatchRunState = {
  status: "idle",
  progress: { completed: 0, total: 0, passed: 0, failed: 0 },
};

export interface UseIndexerBatchTestOptions {
  onIndexerTested?: ((result: IndexerTestResponse) => void) | undefined;
}

export function useIndexerBatchTest({
  onIndexerTested,
}: UseIndexerBatchTestOptions) {
  const [testStates, setTestStates] = useState<Record<string, InlineTestState>>(
    {}
  );
  const [batchState, setBatchState] =
    useState<IndexerBatchRunState>(INITIAL_BATCH_STATE);
  const [batchActiveIds, setBatchActiveIds] = useState<ReadonlySet<string>>(
    () => new Set()
  );

  const mountedRef = useRef(true);
  const singleControllersRef = useRef<Map<string, AbortController>>(new Map());
  const batchControllerRef = useRef<AbortController | null>(null);
  const batchActiveIdsRef = useRef<Set<string>>(new Set());

  const { announcePolite, announceAssertive } = useAnnouncer();

  useEffect(() => {
    mountedRef.current = true;
    const singleControllers = singleControllersRef.current;
    return () => {
      mountedRef.current = false;
      batchControllerRef.current?.abort();
      batchControllerRef.current = null;
      for (const controller of singleControllers.values()) {
        controller.abort();
      }
      singleControllers.clear();
    };
  }, []);

  const handleSingleTestIndexer = useCallback(
    async (indexer: Indexer) => {
      if (batchActiveIdsRef.current.has(indexer.id)) return;

      singleControllersRef.current.get(indexer.id)?.abort();
      const controller = new AbortController();
      singleControllersRef.current.set(indexer.id, controller);

      const displayName = indexer.name?.trim() || indexer.id;
      announcePolite(`Testing ${displayName}...`);
      setTestStates((prev) => ({
        ...prev,
        [indexer.id]: { status: "testing" },
      }));
      try {
        const result = await testIndexer(indexer.id, controller.signal);
        if (
          !mountedRef.current ||
          controller.signal.aborted ||
          singleControllersRef.current.get(indexer.id) !== controller
        ) {
          return;
        }
        const latencyMs = Math.round(result.latency_ms);
        setTestStates((prev) => ({
          ...prev,
          [indexer.id]: {
            status: result.status,
            latencyMs,
            error: result.error,
          },
        }));
        if (result.status === "ok") {
          announcePolite(`${displayName} test passed in ${latencyMs} ms`);
        } else {
          announceAssertive(
            `${displayName} test failed: ${result.error || "Unknown error"}`
          );
        }
        onIndexerTested?.(result);
      } catch (err) {
        if (
          !mountedRef.current ||
          controller.signal.aborted ||
          singleControllersRef.current.get(indexer.id) !== controller ||
          (isAbortError(err) && !(err instanceof FetchTimeoutError))
        ) {
          return;
        }
        const message =
          err instanceof Error && err.message
            ? err.message
            : "Indexer test failed";
        setTestStates((prev) => ({
          ...prev,
          [indexer.id]: {
            status: "error",
            error: message,
          },
        }));
        announceAssertive(`${displayName} test failed: ${message}`);
      } finally {
        if (singleControllersRef.current.get(indexer.id) === controller) {
          singleControllersRef.current.delete(indexer.id);
        }
      }
    },
    [announceAssertive, announcePolite, onIndexerTested]
  );

  const testSingleIndexer = useCallback(
    (indexer: Indexer) => {
      void handleSingleTestIndexer(indexer);
    },
    [handleSingleTestIndexer]
  );

  const cancelBatchTest = useCallback(() => {
    const controller = batchControllerRef.current;
    if (!controller || controller.signal.aborted) return;
    controller.abort();

    const remainingIds = new Set(batchActiveIdsRef.current);
    batchActiveIdsRef.current.clear();
    setBatchActiveIds(new Set());

    if (remainingIds.size > 0) {
      setTestStates((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const id of remainingIds) {
          if (next[id]?.status === "testing") {
            delete next[id];
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }
  }, []);

  const runBatchTest = useCallback(
    async (targets: readonly Indexer[]) => {
      if (targets.length === 0) return;

      batchControllerRef.current?.abort();
      const snapshot = [...targets];
      for (const target of snapshot) {
        singleControllersRef.current.get(target.id)?.abort();
        singleControllersRef.current.delete(target.id);
      }

      const controller = new AbortController();
      batchControllerRef.current = controller;

      const queuedIds = new Set(snapshot.map((i) => i.id));
      batchActiveIdsRef.current = queuedIds;
      setBatchActiveIds(new Set(queuedIds));

      setBatchState({
        status: "running",
        progress: {
          completed: 0,
          total: snapshot.length,
          passed: 0,
          failed: 0,
        },
      });
      announcePolite(
        `Testing ${snapshot.length} indexer${snapshot.length === 1 ? "" : "s"}...`
      );

      const outcome = await runIndexerBatchTest(snapshot, {
        concurrency: MAX_INDEXER_TEST_CONCURRENCY,
        signal: controller.signal,
        onIndexerStart: (indexer) => {
          if (
            !mountedRef.current ||
            controller.signal.aborted ||
            batchControllerRef.current !== controller
          ) {
            return;
          }
          setTestStates((prev) => ({
            ...prev,
            [indexer.id]: { status: "testing" },
          }));
        },
        onIndexerResult: (entry) => {
          if (
            !mountedRef.current ||
            controller.signal.aborted ||
            batchControllerRef.current !== controller
          ) {
            return;
          }
          batchActiveIdsRef.current.delete(entry.indexerId);
          setBatchActiveIds(new Set(batchActiveIdsRef.current));
          setTestStates((prev) => ({
            ...prev,
            [entry.indexerId]: {
              status: entry.status,
              ...(entry.latencyMs !== undefined
                ? { latencyMs: entry.latencyMs }
                : {}),
              error: entry.error ?? null,
            },
          }));
          if (entry.response) {
            onIndexerTested?.(entry.response);
          }
        },
        onProgress: (progress) => {
          if (
            !mountedRef.current ||
            controller.signal.aborted ||
            batchControllerRef.current !== controller
          ) {
            return;
          }
          setBatchState({ status: "running", progress });
        },
      });

      if (!mountedRef.current || batchControllerRef.current !== controller) {
        return;
      }

      batchControllerRef.current = null;

      const leftoverIds = new Set(batchActiveIdsRef.current);
      batchActiveIdsRef.current.clear();
      setBatchActiveIds(new Set());

      if (outcome.cancelled && leftoverIds.size > 0) {
        setTestStates((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const id of leftoverIds) {
            if (next[id]?.status === "testing") {
              delete next[id];
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }

      const finalProgress: IndexerBatchTestProgress = {
        completed: outcome.completed,
        total: outcome.total,
        passed: outcome.passed,
        failed: outcome.failed,
      };

      if (outcome.cancelled) {
        setBatchState({ status: "cancelled", progress: finalProgress });
        announcePolite(
          `Batch test cancelled. ${outcome.completed} of ${outcome.total} completed: ${outcome.passed} passed, ${outcome.failed} failed.`
        );
      } else {
        setBatchState({ status: "done", progress: finalProgress });
        announcePolite(
          `Batch test complete: ${outcome.passed} passed, ${outcome.failed} failed.`
        );
      }
    },
    [announcePolite, onIndexerTested]
  );

  return {
    testStates,
    batchState,
    batchActiveIds,
    testSingleIndexer,
    runBatchTest,
    cancelBatchTest,
  };
}
