import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { useResultBatching } from "./useResultBatching";

function makeResult(id: number): JackettSearchResult {
  return {
    Title: `Result ${id}`,
    Link: `magnet:?xt=urn:btih:${id}`,
    InfoHash: `hash-${id}`,
    Seeders: 10 + id,
    Leechers: 1,
    Size: 1024,
    IndexerId: "1337x",
    Year: 2024,
    Details: `https://example.com/${id}`,
  };
}

describe("useResultBatching", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("debounces small batches and flushes valid results after timeout", () => {
    vi.useFakeTimers();
    let results: JackettSearchResult[] = [];
    const setResults = vi.fn(
      (updater: (prev: JackettSearchResult[]) => JackettSearchResult[]) => {
        results = updater(results);
      }
    );

    const { result } = renderHook(() => useResultBatching({ setResults }));

    act(() => {
      result.current.addResultToBatch(makeResult(1));
      result.current.addResultToBatch({ ...makeResult(2), Title: "   " }); // invalid, ignored
      result.current.addResultToBatch(makeResult(3));
    });

    expect(setResults).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(100);
    });

    expect(setResults).toHaveBeenCalledTimes(1);
    expect(results.map((r) => r.Title)).toEqual(["Result 1", "Result 3"]);
  });

  it("flushes immediately when adaptive batch threshold is reached and clears pending batches on cleanup", () => {
    vi.useFakeTimers();
    let results: JackettSearchResult[] = [];
    const setResults = vi.fn(
      (updater: (prev: JackettSearchResult[]) => JackettSearchResult[]) => {
        results = updater(results);
      }
    );

    const { result } = renderHook(() => useResultBatching({ setResults }));

    // Initial threshold is 10 items
    act(() => {
      for (let i = 1; i <= 10; i++) {
        result.current.addResultToBatch(makeResult(i));
      }
    });

    expect(setResults).toHaveBeenCalledTimes(1);
    expect(results).toHaveLength(10);

    // Queue 2 more and call cleanupBatches before timeout
    act(() => {
      result.current.addResultToBatch(makeResult(11));
      result.current.addResultToBatch(makeResult(12));
      result.current.cleanupBatches();
      vi.advanceTimersByTime(500);
    });

    expect(setResults).toHaveBeenCalledTimes(1);
    expect(results).toHaveLength(10);
  });

  it("preserves exact object references for untouched groups across batches and exposes grouped snapshot", () => {
    vi.useFakeTimers();
    let results: JackettSearchResult[] = [];
    const setResults = vi.fn(
      (updater: (prev: JackettSearchResult[]) => JackettSearchResult[]) => {
        results = updater(results);
      }
    );

    const { result } = renderHook(() => useResultBatching({ setResults }));

    // Batch 1: 2 multi-mirror groups + 1 single group
    act(() => {
      result.current.addResultToBatch(makeResult(1));
      result.current.addResultToBatch({
        ...makeResult(1),
        IndexerId: "tracker-b",
        Seeders: 99,
        Link: "magnet:?xt=urn:btih:1-b",
      });
      result.current.addResultToBatch(makeResult(2));
      result.current.processBatch();
    });

    expect(results).toHaveLength(2);
    const snapshot1 = results;
    expect(result.current.getGroupedResults()).toBe(snapshot1);

    // Batch 2: adds a new group (3) and a mirror to group 2, leaving group 1 untouched
    act(() => {
      result.current.addResultToBatch({
        ...makeResult(2),
        IndexerId: "tracker-c",
        Seeders: 200,
        Link: "magnet:?xt=urn:btih:2-c",
      });
      result.current.addResultToBatch(makeResult(3));
      result.current.processBatch();
    });

    expect(results).toHaveLength(3);
    // Untouched multi-mirror group 0 keeps identical object reference
    expect(results[0]).toBe(snapshot1[0]);
    // Modified group 1 gets a new object reference without mutating snapshot1[1]
    expect(results[1]).not.toBe(snapshot1[1]);
    expect(results[1]?.mirrors).toHaveLength(2);
    expect(snapshot1[1]?.mirrors).toBeUndefined();
    expect(result.current.getGroupedResults()).toBe(results);
  });

  it("preserves grouped state when cleanupBatches is called with preserveGrouped and supports seedGroupedResults", () => {
    let results: JackettSearchResult[] = [];
    const setResults = vi.fn(
      (updater: (prev: JackettSearchResult[]) => JackettSearchResult[]) => {
        results = updater(results);
      }
    );

    const { result } = renderHook(() => useResultBatching({ setResults }));

    act(() => {
      result.current.addResultToBatch(makeResult(1));
      result.current.processBatch();
    });

    const firstSnapshot = results;
    expect(firstSnapshot).toHaveLength(1);

    // Retry cleanup preserves grouped state
    act(() => {
      result.current.cleanupBatches({ preserveGrouped: true });
      result.current.addResultToBatch({
        ...makeResult(1),
        IndexerId: "retry-tracker",
        Seeders: 500,
        Link: "magnet:?xt=urn:btih:1-retry",
      });
      result.current.processBatch();
    });

    expect(results).toHaveLength(1);
    expect(results[0]?.IndexerId).toBe("retry-tracker");
    expect(results[0]?.mirrors).toHaveLength(2);

    // Seed from an external snapshot (e.g. cache hit)
    const seeded = [makeResult(10)];
    act(() => {
      result.current.seedGroupedResults(seeded);
    });
    expect(result.current.getGroupedResults()).toEqual(seeded);
  });
});
