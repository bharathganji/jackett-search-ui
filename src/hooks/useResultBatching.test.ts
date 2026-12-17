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
});
