import { type MutableRefObject, useCallback, useEffect, useRef } from "react";

import type { DownloadClientsStatus } from "./useDownloadClients";

const OPEN_POLL_INTERVAL_MS = 4000;
const CLOSED_POLL_INTERVAL_MS = 30000;
const MAX_BACKOFF_INTERVAL_MS = 30000;

export function computeNextPollDelayMs(
  isDrawerOpen: boolean,
  consecutiveFailures: number
): number {
  if (!isDrawerOpen) {
    return CLOSED_POLL_INTERVAL_MS;
  }
  if (consecutiveFailures > 0) {
    return Math.min(
      MAX_BACKOFF_INTERVAL_MS,
      OPEN_POLL_INTERVAL_MS * 2 ** (consecutiveFailures - 1)
    );
  }
  return OPEN_POLL_INTERVAL_MS;
}

export interface FetchQueueOptions {
  manual?: boolean;
  force?: boolean;
  optimistic?: boolean;
  targetClientId?: string;
}

interface UseDownloadQueuePollingOptions {
  clientId: string;
  hasRemoteClient: boolean;
  isDrawerOpen: boolean;
  discoveryStatus: DownloadClientsStatus;
  persistedClientId: string;
  mountedRef: MutableRefObject<boolean>;
  inFlightRef: MutableRefObject<boolean>;
  unreachableRef: MutableRefObject<boolean>;
  consecutiveFailuresRef: MutableRefObject<number>;
  hydratedClientIdRef: MutableRefObject<string | null>;
  optimisticInFlightClientIdRef: MutableRefObject<string | null>;
  fetchQueueRef: MutableRefObject<
    ((options?: FetchQueueOptions) => Promise<void>) | null
  >;
  abortInFlight: () => void;
  resetQueueState: () => void;
}

export function useDownloadQueuePolling({
  clientId,
  hasRemoteClient,
  isDrawerOpen,
  discoveryStatus,
  persistedClientId,
  mountedRef,
  inFlightRef,
  unreachableRef,
  consecutiveFailuresRef,
  hydratedClientIdRef,
  optimisticInFlightClientIdRef,
  fetchQueueRef,
  abortInFlight,
  resetQueueState,
}: UseDownloadQueuePollingOptions) {
  const timerRef = useRef<number | null>(null);
  const isDrawerOpenRef = useRef(isDrawerOpen);
  isDrawerOpenRef.current = isDrawerOpen;
  const prevDrawerOpenRef = useRef(isDrawerOpen);
  const optimisticAttemptedRef = useRef(false);

  const clearScheduledPoll = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const shouldPoll = useCallback(() => {
    if (discoveryStatus !== "ready" || !hasRemoteClient || !clientId) {
      return false;
    }
    if (typeof document !== "undefined" && document.hidden) return false;
    if (unreachableRef.current && !isDrawerOpenRef.current) return false;
    return true;
  }, [clientId, discoveryStatus, hasRemoteClient, unreachableRef]);

  const scheduleNextPoll = useCallback(() => {
    clearScheduledPoll();
    if (!mountedRef.current || !shouldPoll()) return;
    const delayMs = computeNextPollDelayMs(
      isDrawerOpenRef.current,
      consecutiveFailuresRef.current
    );
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (mountedRef.current && shouldPoll() && !inFlightRef.current) {
        void fetchQueueRef.current?.();
      }
    }, delayMs);
  }, [
    clearScheduledPoll,
    consecutiveFailuresRef,
    fetchQueueRef,
    inFlightRef,
    mountedRef,
    shouldPoll,
  ]);

  // Reset queue when switching to a different client (preserving matching optimistic hydration)
  useEffect(() => {
    if (clientId && hydratedClientIdRef.current === clientId) return;
    if (!clientId && discoveryStatus === "loading") return;
    resetQueueState();
  }, [clientId, discoveryStatus, hydratedClientIdRef, resetQueueState]);

  // Parallel optimistic startup fetch while client discovery is still loading
  useEffect(() => {
    if (discoveryStatus !== "loading") return;
    if (optimisticAttemptedRef.current) return;
    if (typeof document !== "undefined" && document.hidden) return;
    optimisticAttemptedRef.current = true;
    void fetchQueueRef.current?.({
      optimistic: true,
      targetClientId: persistedClientId,
    });
  }, [discoveryStatus, fetchQueueRef, persistedClientId]);

  // Initial fetch & sequential post-completion polling loop
  useEffect(() => {
    if (discoveryStatus === "loading") {
      return;
    }

    if (discoveryStatus === "unconfigured" || !hasRemoteClient || !clientId) {
      clearScheduledPoll();
      abortInFlight();
      return;
    }

    if (shouldPoll()) {
      const hasMatchingHydration = hydratedClientIdRef.current === clientId;
      const hasCompatibleOptimisticInFlight =
        inFlightRef.current &&
        optimisticInFlightClientIdRef.current !== null &&
        (optimisticInFlightClientIdRef.current === clientId ||
          optimisticInFlightClientIdRef.current === "");

      if (hasMatchingHydration) {
        scheduleNextPoll();
      } else if (!hasCompatibleOptimisticInFlight) {
        if (inFlightRef.current) abortInFlight();
        void fetchQueueRef.current?.({ manual: isDrawerOpenRef.current });
      }
    }

    const handleVisibilityChange = () => {
      if (shouldPoll() && !inFlightRef.current) {
        void fetchQueueRef.current?.();
      }
    };

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    return () => {
      clearScheduledPoll();
      if (typeof document !== "undefined") {
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange
        );
      }
      abortInFlight();
    };
  }, [
    abortInFlight,
    clearScheduledPoll,
    clientId,
    discoveryStatus,
    fetchQueueRef,
    hasRemoteClient,
    hydratedClientIdRef,
    inFlightRef,
    optimisticInFlightClientIdRef,
    scheduleNextPoll,
    shouldPoll,
  ]);

  // React to drawer open/close transitions without aborting in-flight requests
  useEffect(() => {
    const wasOpen = prevDrawerOpenRef.current;
    prevDrawerOpenRef.current = isDrawerOpen;
    if (wasOpen === isDrawerOpen) return;

    if (isDrawerOpen) {
      if (!inFlightRef.current && shouldPoll()) {
        clearScheduledPoll();
        void fetchQueueRef.current?.();
      }
    } else if (!inFlightRef.current) {
      scheduleNextPoll();
    }
  }, [
    clearScheduledPoll,
    fetchQueueRef,
    inFlightRef,
    isDrawerOpen,
    scheduleNextPoll,
    shouldPoll,
  ]);

  return { clearScheduledPoll, scheduleNextPoll };
}
