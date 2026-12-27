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

  it("cancels an active batch cleanly and treats repeated cancels before settlement as no-ops", async () => {
    const resolvers: Array<() => void> = [];
    vi.spyOn(indexerApi, "testIndexer").mockImplementation((_id, signal) => {
      return new Promise((_resolve, reject) => {
        signal?.addEventListener("abort", () => {
          resolvers.push(() => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        });
      });
    });

    const { result } = renderHook(() => useIndexerBatchTest({}));

    let runPromise!: Promise<void>;
    act(() => {
      runPromise = result.current.runBatchTest(sampleIndexers);
    });

    expect(result.current.batchState.status).toBe("running");
    expect(result.current.batchActiveIds.size).toBe(2);

    act(() => {
      result.current.cancelBatchTest();
      // Repeated cancel before settlement is a no-op
      result.current.cancelBatchTest();
    });

    expect(result.current.batchActiveIds.size).toBe(0);

    await act(async () => {
      for (const resolve of resolvers) resolve();
      await runPromise;
    });

    expect(result.current.batchState.status).toBe("cancelled");
    expect(result.current.testStates.a).toBeUndefined();
    expect(result.current.testStates.b).toBeUndefined();
  });

  it("prevents an overlapping superseded batch run from clobbering a newer active batch", async () => {
    let run1AbortReject: (() => void) | null = null;
    let run2Resolve: ((res: IndexerTestResponse) => void) | null = null;
    let callCount = 0;

    vi.spyOn(indexerApi, "testIndexer").mockImplementation((id, signal) => {
      callCount += 1;
      if (callCount === 1) {
        return new Promise<IndexerTestResponse>((_resolve, reject) => {
          signal?.addEventListener("abort", () => {
            run1AbortReject = () => {
              const err = new Error("Aborted");
              err.name = "AbortError";
              reject(err);
            };
          });
        });
      }
      return new Promise<IndexerTestResponse>((resolve) => {
        run2Resolve = () =>
          resolve({
            id,
            status: "ok",
            latency_ms: 42,
            error: null,
            circuit_state: "closed",
            cooldown_remaining_s: 0,
            consecutive_failures: 0,
          });
      });
    });

    const { result } = renderHook(() => useIndexerBatchTest({}));

    let run1!: Promise<void>;
    let run2!: Promise<void>;
    act(() => {
      run1 = result.current.runBatchTest([sampleIndexers[0]!]);
    });
    expect(result.current.batchState.status).toBe("running");

    // Start overlapping batch 2 before batch 1 settles
    act(() => {
      run2 = result.current.runBatchTest([sampleIndexers[1]!]);
    });

    // Settle stale batch 1 -> must NOT clobber batch 2's running state, active IDs, or testStates
    await act(async () => {
      run1AbortReject?.();
      await run1;
    });

    expect(result.current.batchState.status).toBe("running");
    expect(result.current.batchActiveIds.has("b")).toBe(true);
    expect(result.current.testStates.b).toEqual({ status: "testing" });

    // Complete batch 2 cleanly
    await act(async () => {
      run2Resolve?.({
        id: "b",
        status: "ok",
        latency_ms: 42,
        error: null,
        circuit_state: "closed",
        cooldown_remaining_s: 0,
        consecutive_failures: 0,
      });
      await run2;
    });

    expect(result.current.batchState.status).toBe("done");
    expect(result.current.testStates.b).toEqual({
      status: "ok",
      latencyMs: 42,
      error: null,
    });
  });

  it("prevents a cancelled batch that settles late from clobbering a restarted batch", async () => {
    let run1AbortReject: (() => void) | null = null;
    let run2Resolve: (() => void) | null = null;
    let callCount = 0;

    vi.spyOn(indexerApi, "testIndexer").mockImplementation((id, signal) => {
      callCount += 1;
      if (callCount === 1) {
        return new Promise<IndexerTestResponse>((_resolve, reject) => {
          signal?.addEventListener("abort", () => {
            run1AbortReject = () => {
              const err = new Error("Aborted");
              err.name = "AbortError";
              reject(err);
            };
          });
        });
      }
      return new Promise<IndexerTestResponse>((resolve) => {
        run2Resolve = () =>
          resolve({
            id,
            status: "ok",
            latency_ms: 55,
            error: null,
            circuit_state: "closed",
            cooldown_remaining_s: 0,
            consecutive_failures: 0,
          });
      });
    });

    const { result } = renderHook(() => useIndexerBatchTest({}));

    let run1!: Promise<void>;
    let run2!: Promise<void>;
    act(() => {
      run1 = result.current.runBatchTest([sampleIndexers[0]!]);
    });

    act(() => {
      result.current.cancelBatchTest();
      run2 = result.current.runBatchTest([sampleIndexers[1]!]);
    });

    // Stale cancelled run 1 settles after run 2 has already started
    await act(async () => {
      run1AbortReject?.();
      await run1;
    });

    expect(result.current.batchState.status).toBe("running");
    expect(result.current.batchActiveIds.has("b")).toBe(true);
    expect(result.current.testStates.b).toEqual({ status: "testing" });

    await act(async () => {
      run2Resolve?.();
      await run2;
    });

    expect(result.current.batchState.status).toBe("done");
    expect(result.current.batchActiveIds.size).toBe(0);
    expect(result.current.testStates.b).toEqual({
      status: "ok",
      latencyMs: 55,
      error: null,
    });
  });
});
