import type { Indexer, IndexerTestResponse } from "@/types/indexer";

import { FetchTimeoutError, isAbortError } from "./fetchWithTimeout";
import { testIndexer } from "./indexerApi";

export const MAX_INDEXER_TEST_CONCURRENCY = 3;

export interface IndexerBatchTestItemResult {
  indexerId: string;
  status: "ok" | "error";
  latencyMs?: number | undefined;
  error?: string | null | undefined;
  response?: IndexerTestResponse | undefined;
}

export interface IndexerBatchTestProgress {
  completed: number;
  total: number;
  passed: number;
  failed: number;
}

export interface IndexerBatchTestOutcome {
  results: IndexerBatchTestItemResult[];
  completed: number;
  total: number;
  passed: number;
  failed: number;
  cancelled: boolean;
}

export async function runIndexerBatchTest(
  indexers: readonly Indexer[],
  options: {
    concurrency?: number;
    signal: AbortSignal;
    onIndexerStart?: (indexer: Indexer) => void;
    onIndexerResult?: (result: IndexerBatchTestItemResult) => void;
    onProgress?: (progress: IndexerBatchTestProgress) => void;
    testFn?: (
      indexerId: string,
      signal?: AbortSignal
    ) => Promise<IndexerTestResponse>;
  }
): Promise<IndexerBatchTestOutcome> {
  const {
    concurrency = MAX_INDEXER_TEST_CONCURRENCY,
    signal,
    onIndexerStart,
    onIndexerResult,
    onProgress,
    testFn = testIndexer,
  } = options;

  const total = indexers.length;
  if (total === 0) {
    return {
      results: [],
      completed: 0,
      total: 0,
      passed: 0,
      failed: 0,
      cancelled: signal.aborted,
    };
  }

  const results: IndexerBatchTestItemResult[] = [];
  let cursor = 0;
  let completed = 0;
  let passed = 0;
  let failed = 0;
  const workerCount = Math.max(1, Math.min(concurrency, total));

  onProgress?.({ completed: 0, total, passed: 0, failed: 0 });

  const worker = async () => {
    while (!signal.aborted) {
      const idx = cursor;
      if (idx >= total) break;
      cursor += 1;
      const indexer = indexers[idx]!;
      onIndexerStart?.(indexer);

      try {
        const response = await testFn(indexer.id, signal);
        if (signal.aborted) break;

        const latencyMs = Math.round(response.latency_ms);
        const entry: IndexerBatchTestItemResult = {
          indexerId: indexer.id,
          status: response.status,
          latencyMs,
          error: response.error,
          response,
        };
        results.push(entry);
        completed += 1;
        if (response.status === "ok") {
          passed += 1;
        } else {
          failed += 1;
        }
        onIndexerResult?.(entry);
        onProgress?.({ completed, total, passed, failed });
      } catch (err) {
        if (
          signal.aborted ||
          (isAbortError(err) && !(err instanceof FetchTimeoutError))
        ) {
          break;
        }
        const message =
          err instanceof Error && err.message
            ? err.message
            : "Indexer test failed";
        const entry: IndexerBatchTestItemResult = {
          indexerId: indexer.id,
          status: "error",
          error: message,
        };
        results.push(entry);
        completed += 1;
        failed += 1;
        onIndexerResult?.(entry);
        onProgress?.({ completed, total, passed, failed });
      }
    }
  };

  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  return {
    results,
    completed,
    total,
    passed,
    failed,
    cancelled: signal.aborted,
  };
}
