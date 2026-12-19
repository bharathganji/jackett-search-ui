import { useRef, useState } from "react";

import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import * as api from "@/lib/api";
import {
  type DownloadQueueTelemetry,
  EMPTY_DOWNLOAD_TELEMETRY,
} from "@/lib/downloadQueueUtils";
import { FetchTimeoutError } from "@/lib/fetchWithTimeout";
import { toast } from "@/lib/toast";

import { useDownloadQueueActions } from "./useDownloadQueueActions";

function createTestHarness(initialClientId: string | null = "qbt-main") {
  return renderHook(
    ({ clientId }: { clientId: string | null }) => {
      const [telemetry, setTelemetry] = useState<DownloadQueueTelemetry>({
        ...EMPTY_DOWNLOAD_TELEMETRY,
        altSpeedEnabled: false,
      });
      const mountedRef = useRef(true);
      const consecutiveFailuresRef = useRef(0);
      const fetchQueue = useRef(vi.fn(async () => {})).current;

      const actions = useDownloadQueueActions({
        clientId,
        telemetry,
        setTelemetry,
        mountedRef,
        consecutiveFailuresRef,
        fetchQueue,
      });

      return { actions, telemetry, mountedRef };
    },
    { initialProps: { clientId: initialClientId } }
  );
}

describe("useDownloadQueueActions", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("recovers from FetchTimeoutError, resets altSpeedPending, and allows retry", async () => {
    const toastErrorSpy = vi.spyOn(toast, "error").mockImplementation(() => 0);
    const toastSuccessSpy = vi
      .spyOn(toast, "success")
      .mockImplementation(() => 0);
    const speedSpy = vi
      .spyOn(api, "setDownloadSpeedLimit")
      .mockRejectedValueOnce(
        new FetchTimeoutError("Request timed out while updating speed limit")
      )
      .mockResolvedValueOnce({
        client_id: "qbt-main",
        alt_speed_enabled: true,
      });

    const { result } = createTestHarness("qbt-main");

    let firstOk = true;
    await act(async () => {
      firstOk = await result.current.actions.toggleAltSpeed();
    });
    expect(firstOk).toBe(false);
    expect(result.current.actions.altSpeedPending).toBe(false);
    expect(toastErrorSpy).toHaveBeenCalledWith(
      "Request timed out while updating speed limit"
    );

    let secondOk = false;
    await act(async () => {
      secondOk = await result.current.actions.toggleAltSpeed();
    });
    expect(secondOk).toBe(true);
    expect(result.current.actions.altSpeedPending).toBe(false);
    expect(result.current.telemetry.altSpeedEnabled).toBe(true);
    expect(toastSuccessSpy).toHaveBeenCalledWith(
      "Alternative speed limits enabled"
    );
    expect(speedSpy).toHaveBeenCalledTimes(2);
  });

  it("blocks duplicate clicks while toggleAltSpeed is in flight", async () => {
    let resolveReq:
      | ((val: { client_id: string; alt_speed_enabled: boolean }) => void)
      | null = null;
    const speedSpy = vi.spyOn(api, "setDownloadSpeedLimit").mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveReq = resolve;
        })
    );

    const { result } = createTestHarness("qbt-main");

    let firstPromise: Promise<boolean>;
    act(() => {
      firstPromise = result.current.actions.toggleAltSpeed();
    });
    expect(result.current.actions.altSpeedPending).toBe(true);

    let duplicateResult = true;
    await act(async () => {
      duplicateResult = await result.current.actions.toggleAltSpeed();
    });
    expect(duplicateResult).toBe(false);
    expect(speedSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveReq?.({ client_id: "qbt-main", alt_speed_enabled: true });
      await firstPromise!;
    });
    expect(result.current.actions.altSpeedPending).toBe(false);
  });

  it("aborts in-flight toggleAltSpeed on clientId change and prevents stale telemetry updates", async () => {
    const toastErrorSpy = vi.spyOn(toast, "error").mockImplementation(() => 0);
    const toastSuccessSpy = vi
      .spyOn(toast, "success")
      .mockImplementation(() => 0);
    let capturedSignal: AbortSignal | undefined;
    let resolveReq:
      | ((val: { client_id: string; alt_speed_enabled: boolean }) => void)
      | null = null;

    vi.spyOn(api, "setDownloadSpeedLimit").mockImplementation(
      (_payload, signal) => {
        capturedSignal = signal;
        return new Promise((resolve, reject) => {
          resolveReq = resolve;
          signal?.addEventListener("abort", () => {
            const err = new Error("The operation was aborted.");
            err.name = "AbortError";
            reject(err);
          });
        });
      }
    );

    const { result, rerender } = createTestHarness("qbt-main");

    let pendingPromise: Promise<boolean>;
    act(() => {
      pendingPromise = result.current.actions.toggleAltSpeed();
    });
    expect(result.current.actions.altSpeedPending).toBe(true);
    expect(capturedSignal?.aborted).toBe(false);

    rerender({ clientId: "tr-secondary" });

    expect(capturedSignal?.aborted).toBe(true);
    await waitFor(() =>
      expect(result.current.actions.altSpeedPending).toBe(false)
    );

    await act(async () => {
      resolveReq?.({ client_id: "qbt-main", alt_speed_enabled: true });
      const ok = await pendingPromise!;
      expect(ok).toBe(false);
    });

    expect(result.current.telemetry.altSpeedEnabled).toBe(false);
    expect(toastErrorSpy).not.toHaveBeenCalled();
    expect(toastSuccessSpy).not.toHaveBeenCalled();
  });

  it("aborts in-flight toggleAltSpeed on unmount without stale toasts", async () => {
    const toastErrorSpy = vi.spyOn(toast, "error").mockImplementation(() => 0);
    let capturedSignal: AbortSignal | undefined;

    vi.spyOn(api, "setDownloadSpeedLimit").mockImplementation(
      (_payload, signal) => {
        capturedSignal = signal;
        return new Promise((_resolve, reject) => {
          signal?.addEventListener("abort", () => {
            const err = new Error("The operation was aborted.");
            err.name = "AbortError";
            reject(err);
          });
        });
      }
    );

    const { result, unmount } = createTestHarness("qbt-main");

    let pendingPromise: Promise<boolean>;
    act(() => {
      pendingPromise = result.current.actions.toggleAltSpeed();
    });
    expect(capturedSignal?.aborted).toBe(false);

    result.current.mountedRef.current = false;
    unmount();

    expect(capturedSignal?.aborted).toBe(true);
    await act(async () => {
      const ok = await pendingPromise!;
      expect(ok).toBe(false);
    });
    expect(toastErrorSpy).not.toHaveBeenCalled();
  });
});
