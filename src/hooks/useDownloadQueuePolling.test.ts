import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  computeNextPollDelayMs,
  useDownloadQueuePolling,
} from "./useDownloadQueuePolling";

describe("useDownloadQueuePolling", () => {
  it("computes exponential backoff when open and 30s when closed", () => {
    expect(computeNextPollDelayMs(false, 0)).toBe(30000);
    expect(computeNextPollDelayMs(true, 0)).toBe(4000);
    expect(computeNextPollDelayMs(true, 1)).toBe(4000);
    expect(computeNextPollDelayMs(true, 2)).toBe(8000);
    expect(computeNextPollDelayMs(true, 3)).toBe(16000);
    expect(computeNextPollDelayMs(true, 5)).toBe(30000);
  });

  it("triggers an initial fetch when ready with a remote client", () => {
    const fetchQueue = vi.fn(async () => {});
    const resetQueueState = vi.fn();
    const abortInFlight = vi.fn();

    renderHook(() =>
      useDownloadQueuePolling({
        clientId: "qbit",
        hasRemoteClient: true,
        isDrawerOpen: true,
        discoveryStatus: "ready",
        persistedClientId: "qbit",
        mountedRef: { current: true },
        inFlightRef: { current: false },
        unreachableRef: { current: false },
        consecutiveFailuresRef: { current: 0 },
        hydratedClientIdRef: { current: null },
        optimisticInFlightClientIdRef: { current: null },
        fetchQueueRef: { current: fetchQueue },
        abortInFlight,
        resetQueueState,
      })
    );

    expect(fetchQueue).toHaveBeenCalledWith({ manual: true });
  });
});
