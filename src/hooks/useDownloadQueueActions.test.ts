import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "@/lib/api";
import { EMPTY_DOWNLOAD_TELEMETRY } from "@/lib/downloadQueueUtils";
import { toast } from "@/lib/toast";

import { useDownloadQueueActions } from "./useDownloadQueueActions";

vi.mock("@/lib/toast", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("useDownloadQueueActions", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(toast.success).mockClear();
    vi.mocked(toast.error).mockClear();
  });

  it("aborts in-flight torrent actions on clientId switch and suppresses stale toasts, failure resets, and refreshes", async () => {
    let capturedSignal: AbortSignal | undefined;
    let resolveRequest!: (val: api.DownloadTorrentActionResponse) => void;

    vi.spyOn(api, "performDownloadTorrentAction").mockImplementation(
      (_payload, signal) => {
        capturedSignal = signal;
        return new Promise((resolve) => {
          resolveRequest = resolve;
        });
      }
    );

    const fetchQueue = vi.fn().mockResolvedValue(undefined);
    const setTelemetry = vi.fn();
    const mountedRef = { current: true };
    const consecutiveFailuresRef = { current: 2 };

    const { result, rerender } = renderHook(
      ({ clientId }: { clientId: string | null }) =>
        useDownloadQueueActions({
          clientId,
          telemetry: EMPTY_DOWNLOAD_TELEMETRY,
          setTelemetry,
          mountedRef,
          consecutiveFailuresRef,
          fetchQueue,
        }),
      { initialProps: { clientId: "client-a" } }
    );

    let actionPromise!: Promise<boolean>;
    act(() => {
      actionPromise = result.current.performBulkAction(["abc123"], "pause");
    });

    expect(result.current.actionPendingHashes.has("abc123")).toBe(true);
    expect(capturedSignal?.aborted).toBe(false);

    // Switch client while action is in-flight
    rerender({ clientId: "client-b" });

    expect(capturedSignal?.aborted).toBe(true);
    expect(result.current.actionPendingHashes.size).toBe(0);

    // Late resolution from client-a must be ignored
    await act(async () => {
      resolveRequest({
        client_id: "client-a",
        action: "pause",
        hashes: ["abc123"],
        success: true,
      });
      const ok = await actionPromise;
      expect(ok).toBe(false);
    });

    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
    expect(fetchQueue).not.toHaveBeenCalled();
    expect(consecutiveFailuresRef.current).toBe(2);
  });

  it("aborts in-flight torrent actions on unmount without emitting error toasts", async () => {
    let capturedSignal: AbortSignal | undefined;
    let rejectRequest!: (err: unknown) => void;

    vi.spyOn(api, "performDownloadTorrentAction").mockImplementation(
      (_payload, signal) => {
        capturedSignal = signal;
        return new Promise((_resolve, reject) => {
          rejectRequest = reject;
        });
      }
    );

    const fetchQueue = vi.fn().mockResolvedValue(undefined);
    const mountedRef = { current: true };
    const consecutiveFailuresRef = { current: 0 };

    const { result, unmount } = renderHook(() =>
      useDownloadQueueActions({
        clientId: "client-a",
        telemetry: EMPTY_DOWNLOAD_TELEMETRY,
        setTelemetry: vi.fn(),
        mountedRef,
        consecutiveFailuresRef,
        fetchQueue,
      })
    );

    let actionPromise!: Promise<boolean>;
    act(() => {
      actionPromise = result.current.performAction("def456", "remove", true);
    });

    expect(capturedSignal?.aborted).toBe(false);

    mountedRef.current = false;
    unmount();

    expect(capturedSignal?.aborted).toBe(true);

    await act(async () => {
      const abortErr = new DOMException("Aborted", "AbortError");
      rejectRequest(abortErr);
      const ok = await actionPromise;
      expect(ok).toBe(false);
    });

    expect(toast.error).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("shows error toast on FetchTimeoutError while active", async () => {
    vi.spyOn(api, "performDownloadTorrentAction").mockRejectedValue(
      new api.FetchTimeoutError("Timed out")
    );

    const fetchQueue = vi.fn().mockResolvedValue(undefined);
    const mountedRef = { current: true };
    const consecutiveFailuresRef = { current: 0 };

    const { result } = renderHook(() =>
      useDownloadQueueActions({
        clientId: "client-a",
        telemetry: EMPTY_DOWNLOAD_TELEMETRY,
        setTelemetry: vi.fn(),
        mountedRef,
        consecutiveFailuresRef,
        fetchQueue,
      })
    );

    let ok = true;
    await act(async () => {
      ok = await result.current.performAction("hash1", "recheck");
    });

    expect(ok).toBe(false);
    expect(toast.error).toHaveBeenCalledWith("Timed out");
    expect(result.current.actionPendingHashes.size).toBe(0);
  });
});
