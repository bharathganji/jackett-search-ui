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

  it("evicts oldest entries deterministically in a same-millisecond 25-entry burst and refreshes overwritten keys", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-01T00:00:00Z"));
    const { result } = renderHook(() => useSearchCache());

    // 25 insertions at the exact same millisecond
    act(() => {
      for (let i = 0; i < 25; i++) {
        result.current.setCachedResults(`burst-${i}`, [sampleResult]);
      }
    });

    expect(result.current.getCacheStats().totalEntries).toBe(20);
    // First 5 evicted, newest 20 kept
    for (let i = 0; i < 5; i++) {
      expect(result.current.getCachedResults(`burst-${i}`)).toBeNull();
    }
    for (let i = 5; i < 25; i++) {
      expect(result.current.getCachedResults(`burst-${i}`)).toEqual([
        sampleResult,
      ]);
    }

    // Overwriting an existing key at capacity must not evict another entry
    // and moves that key to the newest position
    const updatedResult: JackettSearchResult = {
      ...sampleResult,
      Title: "Updated Burst 5",
    };
    act(() => {
      result.current.setCachedResults("burst-5", [updatedResult]);
    });
    expect(result.current.getCacheStats().totalEntries).toBe(20);
    expect(result.current.getCachedResults("burst-5")).toEqual([updatedResult]);
    expect(result.current.getCachedResults("burst-6")).toEqual([sampleResult]);

    // Inserting one more key now evicts burst-6 (now the oldest), keeping burst-5
    act(() => {
      result.current.setCachedResults("burst-25", [sampleResult]);
    });
    expect(result.current.getCacheStats().totalEntries).toBe(20);
    expect(result.current.getCachedResults("burst-6")).toBeNull();
    expect(result.current.getCachedResults("burst-5")).toEqual([updatedResult]);
    expect(result.current.getCachedResults("burst-25")).toEqual([sampleResult]);
  });

  it("bypasses reads/writes when disabled and clears cache on enter and exit transitions", () => {
    const { result, rerender } = renderHook(
      ({ disabled }: { disabled: boolean }) => useSearchCache({ disabled }),
      { initialProps: { disabled: false } }
    );

    act(() => {
      result.current.setCachedResults("ubuntu", [sampleResult]);
    });
    expect(result.current.getCachedResults("ubuntu")).toEqual([sampleResult]);
    expect(result.current.getCacheStats().totalEntries).toBe(1);

    // Entering Incognito (disabled = true) clears existing cache and blocks reads/writes
    rerender({ disabled: true });
    expect(result.current.getCacheStats().totalEntries).toBe(0);
    expect(result.current.getCachedResults("ubuntu")).toBeNull();

    act(() => {
      result.current.setCachedResults("secret", [sampleResult]);
    });
    expect(result.current.getCacheStats().totalEntries).toBe(0);
    expect(result.current.getCachedResults("secret")).toBeNull();

    // Exiting Incognito (disabled = false) keeps cache clean and re-enables caching
    rerender({ disabled: false });
    expect(result.current.getCacheStats().totalEntries).toBe(0);
    expect(result.current.getCachedResults("secret")).toBeNull();

    act(() => {
      result.current.setCachedResults("fedora", [sampleResult]);
    });
    expect(result.current.getCachedResults("fedora")).toEqual([sampleResult]);
  });
});
