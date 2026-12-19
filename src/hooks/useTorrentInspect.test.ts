import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FetchTimeoutError } from "@/lib/fetchWithTimeout";
import * as torrentInspectApi from "@/lib/torrentInspectApi";

import {
  MAX_INSPECT_CACHE_ENTRIES,
  clearTorrentInspectCache,
  useTorrentInspect,
} from "./useTorrentInspect";

function makeResponse(name: string): torrentInspectApi.TorrentInspectResponse {
  return {
    source: "torrent",
    name,
    info_hash: `hash-${name}`,
    total_size: 1024,
    total_files: 1,
    truncated: false,
    is_private: false,
    piece_length: 16384,
    piece_count: 1,
    comment: null,
    creation_date: null,
    trackers: [],
    files: [{ path: `${name}.mkv`, size: 1024 }],
    extensions: [{ extension: ".mkv", count: 1, size: 1024 }],
    suspicious_files: [],
  };
}

describe("useTorrentInspect", () => {
  beforeEach(() => {
    clearTorrentInspectCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearTorrentInspectCache();
  });

  it("does not fetch while inactive, fetches when active, and serves subsequent hits from cache", async () => {
    const inspectSpy = vi
      .spyOn(torrentInspectApi, "inspectTorrent")
      .mockResolvedValue(makeResponse("Movie.A"));

    const { result, rerender } = renderHook(
      ({ url, active }: { url: string | null; active: boolean }) =>
        useTorrentInspect(url, active),
      { initialProps: { url: "https://example.com/a.torrent", active: false } }
    );

    expect(inspectSpy).not.toHaveBeenCalled();
    expect(result.current.data).toBeNull();

    rerender({ url: "https://example.com/a.torrent", active: true });
    await waitFor(() => expect(result.current.data?.name).toBe("Movie.A"));
    expect(inspectSpy).toHaveBeenCalledTimes(1);

    // Re-mounting with same URL hits cache without re-fetching
    const { result: secondResult } = renderHook(() =>
      useTorrentInspect("https://example.com/a.torrent", true)
    );
    expect(secondResult.current.data?.name).toBe("Movie.A");
    expect(inspectSpy).toHaveBeenCalledTimes(1);
  });

  it("evicts oldest entry after MAX_INSPECT_CACHE_ENTRIES and refreshes recency on hit", async () => {
    const inspectSpy = vi
      .spyOn(torrentInspectApi, "inspectTorrent")
      .mockImplementation(async (url) => makeResponse(url));

    const { rerender } = renderHook(
      ({ url }: { url: string }) => useTorrentInspect(url, true),
      { initialProps: { url: "https://example.com/0.torrent" } }
    );
    await waitFor(() => expect(inspectSpy).toHaveBeenCalledTimes(1));

    // Fill cache to capacity (indices 0..24)
    for (let i = 1; i < MAX_INSPECT_CACHE_ENTRIES; i++) {
      rerender({ url: `https://example.com/${i}.torrent` });
      await waitFor(() => expect(inspectSpy).toHaveBeenCalledTimes(i + 1));
    }

    // Touch index 0 so it becomes most-recently used; index 1 is now LRU
    rerender({ url: "https://example.com/0.torrent" });
    expect(inspectSpy).toHaveBeenCalledTimes(MAX_INSPECT_CACHE_ENTRIES);

    // Insert one more entry (index 25) -> should evict index 1, keeping index 0
    rerender({ url: "https://example.com/25.torrent" });
    await waitFor(() =>
      expect(inspectSpy).toHaveBeenCalledTimes(MAX_INSPECT_CACHE_ENTRIES + 1)
    );

    // Index 0 should still be cached (no new fetch)
    rerender({ url: "https://example.com/0.torrent" });
    expect(inspectSpy).toHaveBeenCalledTimes(MAX_INSPECT_CACHE_ENTRIES + 1);

    // Index 1 was evicted, so requesting it triggers a new fetch
    rerender({ url: "https://example.com/1.torrent" });
    await waitFor(() =>
      expect(inspectSpy).toHaveBeenCalledTimes(MAX_INSPECT_CACHE_ENTRIES + 2)
    );
  });

  it("surfaces errors and retries on demand", async () => {
    const inspectSpy = vi
      .spyOn(torrentInspectApi, "inspectTorrent")
      .mockRejectedValueOnce(new Error("Network down"))
      .mockResolvedValueOnce(makeResponse("Recovered"));

    const { result } = renderHook(() =>
      useTorrentInspect("https://example.com/retry.torrent", true)
    );

    await waitFor(() => expect(result.current.error).toBe("Network down"));

    act(() => {
      result.current.retry();
    });

    await waitFor(() => expect(result.current.data?.name).toBe("Recovered"));
    expect(result.current.error).toBeNull();
    expect(inspectSpy).toHaveBeenCalledTimes(2);
  });

  it("surfaces FetchTimeoutError while ignoring caller-initiated AbortError", async () => {
    const inspectSpy = vi
      .spyOn(torrentInspectApi, "inspectTorrent")
      .mockRejectedValueOnce(
        new FetchTimeoutError("Request timed out while inspecting torrent file")
      );

    const { result, unmount } = renderHook(() =>
      useTorrentInspect("https://example.com/slow.torrent", true)
    );

    await waitFor(() =>
      expect(result.current.error).toBe(
        "Request timed out while inspecting torrent file"
      )
    );
    expect(result.current.loading).toBe(false);
    expect(inspectSpy).toHaveBeenCalledTimes(1);

    let capturedSignal: AbortSignal | undefined;
    inspectSpy.mockImplementationOnce((_url, signal) => {
      capturedSignal = signal;
      return new Promise((_resolve, reject) => {
        signal?.addEventListener("abort", () => {
          const err = new Error("The operation was aborted.");
          err.name = "AbortError";
          reject(err);
        });
      });
    });

    act(() => {
      result.current.retry();
    });
    expect(capturedSignal?.aborted).toBe(false);
    unmount();
    expect(capturedSignal?.aborted).toBe(true);
  });
});
