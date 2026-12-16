import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { useSearchCache } from "./useSearchCache";

const sampleResult: JackettSearchResult = {
  Title: "Ubuntu 24.04",
  Link: "magnet:?xt=urn:btih:abc",
  InfoHash: "abc",
  Seeders: 100,
  Leechers: 10,
  Size: 1024,
  IndexerId: "1337x",
  Year: 2024,
  Details: "https://example.com",
};

describe("useSearchCache", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("stores and retrieves cached results within the 5-minute TTL", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useSearchCache());

    act(() => {
      result.current.setCachedResults("Ubuntu", [sampleResult]);
    });

    expect(result.current.getCachedResults("ubuntu")).toEqual([sampleResult]);

    // Expire after 5 minutes + 1ms
    vi.advanceTimersByTime(5 * 60 * 1000 + 1);
    expect(result.current.getCachedResults("ubuntu")).toBeNull();
  });

  it("evicts the oldest entry when exceeding 20 entries", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useSearchCache());

    act(() => {
      for (let i = 0; i < 21; i++) {
        vi.advanceTimersByTime(10);
        result.current.setCachedResults(`query-${i}`, [sampleResult]);
      }
    });

    expect(result.current.getCacheStats().totalEntries).toBe(20);
    expect(result.current.getCachedResults("query-0")).toBeNull();
    expect(result.current.getCachedResults("query-20")).toEqual([sampleResult]);
  });
});
