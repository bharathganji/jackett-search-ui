import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import * as indexerApi from "@/lib/indexerApi";
import type { Indexer, IndexerTestResponse } from "@/types/indexer";

import { useIndexerBatchTest } from "./useIndexerBatchTest";

const sampleIndexers: Indexer[] = [
  { id: "a", name: "Alpha", site_link: "https://a.example" },
  { id: "b", name: "Beta", site_link: "https://b.example" },
];

describe("useIndexerBatchTest", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("runs batch tests, updates testStates, calls onIndexerTested, and completes cleanly", async () => {
    const onIndexerTested = vi.fn();
    vi.spyOn(indexerApi, "testIndexer").mockImplementation(
      async (id): Promise<IndexerTestResponse> => ({
        id,
        status: id === "a" ? "ok" : "error",
        latency_ms: 110,
        error: id === "a" ? null : "Timeout",
        circuit_state: id === "a" ? "closed" : "open",
        cooldown_remaining_s: id === "a" ? 0 : 30,
        consecutive_failures: id === "a" ? 0 : 2,
      })
    );

    const { result } = renderHook(() =>
      useIndexerBatchTest({ onIndexerTested })
    );

    await act(async () => {
      await result.current.runBatchTest(sampleIndexers);
    });

    expect(result.current.batchState.status).toBe("done");
    expect(result.current.batchState.progress).toEqual({
      completed: 2,
      total: 2,
      passed: 1,
      failed: 1,
    });
    expect(result.current.testStates.a).toEqual({
      status: "ok",
      latencyMs: 110,
      error: null,
    });
    expect(result.current.testStates.b).toEqual({
      status: "error",
      latencyMs: 110,
      error: "Timeout",
    });
    expect(onIndexerTested).toHaveBeenCalledTimes(2);
  });

  it("aborts in-flight batch and single probes on unmount", async () => {
    const signals: AbortSignal[] = [];
    vi.spyOn(indexerApi, "testIndexer").mockImplementation((_id, signal) => {
      if (signal) signals.push(signal);
      return new Promise((_resolve, reject) => {
        signal?.addEventListener("abort", () => {
          const err = new Error("Aborted");
          err.name = "AbortError";
          reject(err);
        });
      });
    });

    const { result, unmount } = renderHook(() => useIndexerBatchTest({}));

    act(() => {
      void result.current.runBatchTest(sampleIndexers);
    });

    expect(signals.length).toBeGreaterThan(0);
    unmount();
    expect(signals.every((s) => s.aborted)).toBe(true);
  });
});
