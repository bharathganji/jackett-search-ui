import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DownloadTorrentItem } from "@/lib/api";

import { useDownloadQueue } from "./useDownloadQueue";

vi.mock("@/lib/toast", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

const torrentA: DownloadTorrentItem = {
  info_hash: "aaa111",
  name: "Dune.Part.Two",
  state: "downloading",
  progress: 0.5,
  size: 1024,
  download_speed: 1000,
  upload_speed: 100,
  eta: 60,
  category: "movies",
  tags: ["4k"],
  save_path: "/downloads",
};

describe("useDownloadQueue", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("polls sequentially with exponential backoff on failures and resets delay on recovery", async () => {
    let callCount = 0;
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(() => {
      callCount++;
      if (callCount <= 4) {
        return Promise.resolve(
          new Response("Service Unavailable", { status: 503 })
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({ client_id: "qbit", torrents: [torrentA] }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
    });

    const { result } = renderHook(() =>
      useDownloadQueue({
        clientId: "qbit",
        hasRemoteClient: true,
        isDrawerOpen: true,
      })
    );

    // Initial immediate fetch (failure #1 -> schedules 4000ms)
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(result.current.unreachable).toBe(true);

    // Does NOT trigger an immediate retry storm when unreachable flips to true
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3999);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // At 4000ms -> failure #2 -> schedules 8000ms
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    // At +7999ms -> still 2 calls
    await act(async () => {
      await vi.advanceTimersByTimeAsync(7999);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    // At +8000ms -> failure #3 -> schedules 16000ms
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(3);

    // At +16000ms -> failure #4 -> schedules 30000ms (capped)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(16000);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(4);

    // At +30000ms -> success! Resets backoff to 4000ms
    await act(async () => {
      await vi.advanceTimersByTimeAsync(30000);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(5);
    expect(result.current.unreachable).toBe(false);
    expect(result.current.torrents).toHaveLength(1);
  });

  it("preserves torrents, liveInfoHashes, and liveBadgeByHash references across unchanged polls", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({ client_id: "qbit", torrents: [{ ...torrentA }] }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );

    const { result } = renderHook(() =>
      useDownloadQueue({
        clientId: "qbit",
        hasRemoteClient: true,
        isDrawerOpen: true,
      })
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    const firstTorrents = result.current.torrents;
    const firstHashes = result.current.liveInfoHashes;
    const firstBadges = result.current.liveBadgeByHash;
    const firstBadge = firstBadges.get("aaa111");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });

    expect(result.current.torrents).toBe(firstTorrents);
    expect(result.current.liveInfoHashes).toBe(firstHashes);
    expect(result.current.liveBadgeByHash).toBe(firstBadges);
    expect(result.current.liveBadgeByHash.get("aaa111")).toBe(firstBadge);
  });

  it("does not poll on visibilitychange when enabled is false and resets state on client switch", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(
          JSON.stringify({ client_id: "qbit", torrents: [torrentA] }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const { result, rerender } = renderHook(
      ({
        clientId,
        hasRemoteClient,
        isDrawerOpen,
      }: {
        clientId: string;
        hasRemoteClient: boolean;
        isDrawerOpen: boolean;
      }) => useDownloadQueue({ clientId, hasRemoteClient, isDrawerOpen }),
      {
        initialProps: {
          clientId: "qbit",
          hasRemoteClient: false,
          isDrawerOpen: false,
        },
      }
    );

    document.dispatchEvent(new Event("visibilitychange"));
    expect(fetchSpy).not.toHaveBeenCalled();

    rerender({ clientId: "qbit", hasRemoteClient: true, isDrawerOpen: true });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(result.current.torrents).toHaveLength(1);

    rerender({ clientId: "trans", hasRemoteClient: true, isDrawerOpen: true });
    expect(result.current.actionPendingHashes.size).toBe(0);
  });

  it("ignores stale non-optimistic refresh calls for a previous client without aborting the new client poll", async () => {
    let resolveTrans: ((res: Response) => void) | null = null;
    const signals: AbortSignal[] = [];

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation((input, init) => {
        const url = String(input);
        if (init?.signal) signals.push(init.signal);
        if (url.includes("client_id=qbit")) {
          return Promise.resolve(
            new Response(
              JSON.stringify({ client_id: "qbit", torrents: [torrentA] }),
              { status: 200, headers: { "Content-Type": "application/json" } }
            )
          );
        }
        return new Promise<Response>((resolve) => {
          resolveTrans = resolve;
        });
      });

    const { result, rerender } = renderHook(
      ({ clientId }: { clientId: string }) =>
        useDownloadQueue({
          clientId,
          hasRemoteClient: true,
          isDrawerOpen: true,
        }),
      { initialProps: { clientId: "qbit" } }
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.torrents).toHaveLength(1);

    const staleRefresh = result.current.refresh;

    // Switch to trans; a new poll starts and remains in flight
    rerender({ clientId: "trans" });
    await act(async () => {
      await Promise.resolve();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    const transSignal = signals[signals.length - 1];
    expect(transSignal?.aborted).toBe(false);

    // Calling the stale qbit refresh must be a no-op and must not abort trans
    await act(async () => {
      await staleRefresh();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(transSignal?.aborted).toBe(false);

    // Resolving trans populates the new client's queue
    await act(async () => {
      resolveTrans?.(
        new Response(
          JSON.stringify({
            client_id: "trans",
            torrents: [
              { ...torrentA, info_hash: "bbb222", name: "Trans.Item" },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(result.current.torrents).toHaveLength(1);
    expect(result.current.torrents[0]?.info_hash).toBe("bbb222");
  });

  it("keeps an in-flight refresh() alive across drawer toggles, populates torrents, and resets loading to false", async () => {
    let resolveRefresh: ((res: Response) => void) | null = null;
    const signals: AbortSignal[] = [];
    let callNum = 0;

    vi.spyOn(globalThis, "fetch").mockImplementation((_input, init) => {
      callNum++;
      if (init?.signal) signals.push(init.signal);
      if (callNum === 1) {
        return Promise.resolve(
          new Response(JSON.stringify({ client_id: "qbit", torrents: [] }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })
        );
      }
      return new Promise<Response>((resolve) => {
        resolveRefresh = resolve;
      });
    });

    const { result, rerender } = renderHook(
      ({ isDrawerOpen }: { isDrawerOpen: boolean }) =>
        useDownloadQueue({
          clientId: "qbit",
          hasRemoteClient: true,
          isDrawerOpen,
        }),
      { initialProps: { isDrawerOpen: false } }
    );

    // Initial hydration while closed
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(result.current.torrents).toHaveLength(0);

    // Trigger manual refresh (e.g. handleAfterSend)
    act(() => {
      void result.current.refresh();
    });
    expect(result.current.loading).toBe(true);
    const refreshSignal = signals[signals.length - 1];
    expect(refreshSignal?.aborted).toBe(false);

    // Open and close drawer while refresh is in flight -> must NOT abort
    rerender({ isDrawerOpen: true });
    expect(refreshSignal?.aborted).toBe(false);
    rerender({ isDrawerOpen: false });
    expect(refreshSignal?.aborted).toBe(false);
    rerender({ isDrawerOpen: true });
    expect(refreshSignal?.aborted).toBe(false);

    // Resolve in-flight refresh -> populates torrents and resets loading to false
    await act(async () => {
      resolveRefresh?.(
        new Response(
          JSON.stringify({ client_id: "qbit", torrents: [torrentA] }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(result.current.loading).toBe(false);
    expect(result.current.torrents).toHaveLength(1);
    expect(result.current.torrents[0]?.info_hash).toBe("aaa111");
  });

  it("triggers an immediate recovery probe on reopen after unreachable backoff and switches idle cadence from 4s to 30s on close", async () => {
    let callCount = 0;
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(() => {
      callCount++;
      if (callCount === 1) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ client_id: "qbit", torrents: [torrentA] }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          )
        );
      }
      if (callCount === 2) {
        return Promise.resolve(
          new Response("Service Unavailable", { status: 503 })
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({ client_id: "qbit", torrents: [torrentA] }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
    });

    const { result, rerender } = renderHook(
      ({ isDrawerOpen }: { isDrawerOpen: boolean }) =>
        useDownloadQueue({
          clientId: "qbit",
          hasRemoteClient: true,
          isDrawerOpen,
        }),
      { initialProps: { isDrawerOpen: true } }
    );

    // Call 1: initial hydration succeeds
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Call 2 at +4000ms: fails -> marks unreachable while preserving hydration
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(result.current.unreachable).toBe(true);
    expect(result.current.error).not.toBeNull();

    // Close drawer while unreachable -> pauses polling
    rerender({ isDrawerOpen: false });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(35000);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    // Reopen drawer -> triggers immediate probe without waiting for backoff timer
    rerender({ isDrawerOpen: true });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(3);
    expect(result.current.unreachable).toBe(false);
    expect(result.current.error).toBeNull();

    // Close idle healthy drawer -> switches from 4s open cadence to 30s closed cadence
    rerender({ isDrawerOpen: false });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(29999);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(3);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(fetchSpy).toHaveBeenCalledTimes(4);
  });
});
