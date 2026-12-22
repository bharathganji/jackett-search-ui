import { describe, expect, it, vi } from "vitest";

import { FetchTimeoutError } from "@/lib/fetchWithTimeout";
import type { Indexer, IndexerTestResponse } from "@/types/indexer";

import {
  type IndexerBatchTestItemResult,
  type IndexerBatchTestProgress,
  MAX_INDEXER_TEST_CONCURRENCY,
  runIndexerBatchTest,
} from "./indexerBatchTestRunner";

function makeIndexer(id: string): Indexer {
  return {
    id,
    name: id.toUpperCase(),
    site_link: `https://${id}.example`,
  };
}

function makeOkResponse(id: string, latencyMs = 100): IndexerTestResponse {
  return {
    id,
    status: "ok",
    latency_ms: latencyMs,
    error: null,
    circuit_state: "closed",
    cooldown_remaining_s: 0,
    consecutive_failures: 0,
  };
}

describe("runIndexerBatchTest", () => {
  it("returns empty outcome immediately for an empty list", async () => {
    const controller = new AbortController();
    const onProgress = vi.fn();

    const outcome = await runIndexerBatchTest([], {
      signal: controller.signal,
      onProgress,
    });

    expect(outcome).toEqual({
      results: [],
      completed: 0,
      total: 0,
      passed: 0,
      failed: 0,
      cancelled: false,
    });
    expect(onProgress).not.toHaveBeenCalled();
  });

  it("caps concurrent testIndexer calls at 3 workers and reports live progress", async () => {
    const indexers = ["a", "b", "c", "d", "e", "f", "g"].map(makeIndexer);
    let inFlight = 0;
    let peakConcurrency = 0;
    const started: string[] = [];
    const results: IndexerBatchTestItemResult[] = [];
    const progressEvents: IndexerBatchTestProgress[] = [];

    const testFn = vi.fn(async (id: string): Promise<IndexerTestResponse> => {
      inFlight += 1;
      peakConcurrency = Math.max(peakConcurrency, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 10));
      inFlight -= 1;
      if (id === "c") {
        return {
          id,
          status: "error",
          latency_ms: 250,
          error: "Cloudflare challenge",
          circuit_state: "open",
          cooldown_remaining_s: 60,
          consecutive_failures: 3,
        };
      }
      if (id === "e") {
        throw new FetchTimeoutError("Request timed out");
      }
      return makeOkResponse(id, 120.4);
    });

    const controller = new AbortController();
    const outcome = await runIndexerBatchTest(indexers, {
      signal: controller.signal,
      testFn,
      onIndexerStart: (idx) => started.push(idx.id),
      onIndexerResult: (res) => results.push(res),
      onProgress: (p) => progressEvents.push(p),
    });

    expect(MAX_INDEXER_TEST_CONCURRENCY).toBe(3);
    expect(peakConcurrency).toBe(3);
    expect(started).toHaveLength(7);
    expect(results).toHaveLength(7);
    expect(outcome.completed).toBe(7);
    expect(outcome.total).toBe(7);
    expect(outcome.passed).toBe(5);
    expect(outcome.failed).toBe(2);
    expect(outcome.cancelled).toBe(false);
    expect(progressEvents[0]).toEqual({
      completed: 0,
      total: 7,
      passed: 0,
      failed: 0,
    });
    expect(progressEvents[progressEvents.length - 1]).toEqual({
      completed: 7,
      total: 7,
      passed: 5,
      failed: 2,
    });

    const timeoutResult = results.find((r) => r.indexerId === "e");
    expect(timeoutResult).toEqual({
      indexerId: "e",
      status: "error",
      error: "Request timed out",
    });
  });

  it("aborts active requests on cancel, stops queued probes, and preserves completed results", async () => {
    const indexers = ["a", "b", "c", "d", "e"].map(makeIndexer);
    const controller = new AbortController();
    const started: string[] = [];
    const results: IndexerBatchTestItemResult[] = [];
    let releaseFirst!: () => void;

    const testFn = vi.fn(
      (id: string, signal?: AbortSignal): Promise<IndexerTestResponse> => {
        started.push(id);
        if (id === "a") {
          return new Promise((resolve) => {
            releaseFirst = () => resolve(makeOkResponse(id, 42));
          });
        }
        return new Promise((_resolve, reject) => {
          signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        });
      }
    );

    const runPromise = runIndexerBatchTest(indexers, {
      concurrency: 2,
      signal: controller.signal,
      testFn,
      onIndexerResult: (res) => {
        results.push(res);
        // Cancel immediately after first result completes
        controller.abort();
      },
    });

    await vi.waitFor(() => expect(started).toEqual(["a", "b"]));
    releaseFirst();

    const outcome = await runPromise;

    expect(outcome.cancelled).toBe(true);
    expect(outcome.completed).toBe(1);
    expect(outcome.passed).toBe(1);
    expect(outcome.failed).toBe(0);
    expect(results).toHaveLength(1);
    expect(results[0]?.indexerId).toBe("a");
    // Queued indexers c, d, e should never have started
    expect(started).toEqual(["a", "b"]);
  });
});
