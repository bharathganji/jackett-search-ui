import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  ApiHttpError,
  type DownloadTorrentItem,
  fetchDownloadTorrents,
} from "@/lib/api";
import {
  type DownloadQueueTelemetry,
  EMPTY_DOWNLOAD_TELEMETRY,
  buildLiveStatusByHash,
  isDownloadingQueueState,
  stabilizeLiveBadges,
  stabilizeLiveInfoHashes,
  stabilizeTelemetry,
  stabilizeTorrentList,
} from "@/lib/downloadQueueUtils";
import type { LiveStatusBadge } from "@/lib/downloadStatus";

import type { DownloadClientsStatus } from "./useDownloadClients";
import { useDownloadQueueActions } from "./useDownloadQueueActions";

const OPEN_POLL_INTERVAL_MS = 4000;
const CLOSED_POLL_INTERVAL_MS = 30000;
const MAX_BACKOFF_INTERVAL_MS = 30000;

interface UseDownloadQueueOptions {
  clientId: string;
  hasRemoteClient: boolean;
  isDrawerOpen: boolean;
  discoveryStatus?: DownloadClientsStatus | undefined;
  persistedClientId?: string | undefined;
}

export function useDownloadQueue({
  clientId,
  hasRemoteClient,
  isDrawerOpen,
  discoveryStatus = "ready",
  persistedClientId = "",
}: UseDownloadQueueOptions) {
  const [torrents, setTorrents] = useState<DownloadTorrentItem[]>([]);
  const [telemetry, setTelemetry] = useState<DownloadQueueTelemetry>(
    EMPTY_DOWNLOAD_TELEMETRY
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unreachable, setUnreachable] = useState(false);

  const mountedRef = useRef(true);
  const controllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const unreachableRef = useRef(false);
  const consecutiveFailuresRef = useRef(0);
  const isDrawerOpenRef = useRef(isDrawerOpen);
  isDrawerOpenRef.current = isDrawerOpen;
  const prevDrawerOpenRef = useRef(isDrawerOpen);
  const discoveryStatusRef = useRef<DownloadClientsStatus>(discoveryStatus);
  discoveryStatusRef.current = discoveryStatus;
  const authoritativeClientIdRef = useRef(clientId);
  authoritativeClientIdRef.current = clientId;
  const hydratedClientIdRef = useRef<string | null>(null);
  const optimisticInFlightClientIdRef = useRef<string | null>(null);
  const optimisticAttemptedRef = useRef(false);
  const etagByClientRef = useRef<Map<string, string>>(new Map());

  const prevLiveInfoHashesRef = useRef<Set<string>>(new Set());
  const prevLiveBadgesRef = useRef<Map<string, LiveStatusBadge>>(new Map());

  const updateUnreachable = useCallback((value: boolean) => {
    unreachableRef.current = value;
    setUnreachable(value);
  }, []);

  const resetQueueState = useCallback(() => {
    hydratedClientIdRef.current = null;
    etagByClientRef.current.clear();
    setTorrents((prev) => (prev.length === 0 ? prev : []));
    setTelemetry((prev) => stabilizeTelemetry(prev, EMPTY_DOWNLOAD_TELEMETRY));
    setError(null);
    updateUnreachable(false);
    consecutiveFailuresRef.current = 0;
  }, [updateUnreachable]);

  const clearScheduledPoll = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const abortInFlight = useCallback(() => {
    if (!controllerRef.current) return;
    controllerRef.current.abort();
    controllerRef.current = null;
    inFlightRef.current = false;
    optimisticInFlightClientIdRef.current = null;
  }, []);

  // Mount-only lifecycle effect so polling restarts never flip mountedRef
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const shouldPoll = useCallback(() => {
    if (discoveryStatus !== "ready" || !hasRemoteClient || !clientId) {
      return false;
    }
    if (typeof document !== "undefined" && document.hidden) return false;
    if (unreachableRef.current && !isDrawerOpenRef.current) return false;
    return true;
  }, [clientId, discoveryStatus, hasRemoteClient]);

  const computeNextDelayMs = useCallback(() => {
    if (!isDrawerOpenRef.current) {
      return CLOSED_POLL_INTERVAL_MS;
    }
    const failures = consecutiveFailuresRef.current;
    if (failures > 0) {
      return Math.min(
        MAX_BACKOFF_INTERVAL_MS,
        OPEN_POLL_INTERVAL_MS * 2 ** (failures - 1)
      );
    }
    return OPEN_POLL_INTERVAL_MS;
  }, []);

  const fetchQueueRef = useRef<
    | ((options?: {
        manual?: boolean;
        force?: boolean;
        optimistic?: boolean;
        targetClientId?: string;
      }) => Promise<void>)
    | null
  >(null);

  const scheduleNextPoll = useCallback(() => {
    clearScheduledPoll();
    if (!mountedRef.current || !shouldPoll()) return;
    const delayMs = computeNextDelayMs();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      if (mountedRef.current && shouldPoll() && !inFlightRef.current) {
        void fetchQueueRef.current?.();
      }
    }, delayMs);
  }, [clearScheduledPoll, computeNextDelayMs, shouldPoll]);

  const fetchQueue = useCallback(
    async (options?: {
      manual?: boolean;
      force?: boolean;
      optimistic?: boolean;
      targetClientId?: string;
    }) => {
      const isOptimistic = Boolean(options?.optimistic);
      const effectiveClientId = isOptimistic
        ? (options?.targetClientId ?? "")
        : clientId;

      if (
        !isOptimistic &&
        effectiveClientId &&
        effectiveClientId !== authoritativeClientIdRef.current
      ) {
        return;
      }

      if (!isOptimistic && (!hasRemoteClient || !effectiveClientId)) {
        clearScheduledPoll();
        resetQueueState();
        return;
      }

      if (!options?.manual && !options?.force && inFlightRef.current) {
        return;
      }

      clearScheduledPoll();

      if (options?.force) {
        if (effectiveClientId)
          etagByClientRef.current.delete(effectiveClientId);
        else etagByClientRef.current.clear();
        controllerRef.current?.abort();
      }

      const controller = new AbortController();
      controllerRef.current = controller;
      inFlightRef.current = true;
      if (isOptimistic) {
        optimisticInFlightClientIdRef.current = effectiveClientId;
      }

      if (options?.manual) {
        setLoading(true);
      }

      let shouldRefetchAuthoritative = false;
      const requestEtag =
        options?.force || !effectiveClientId
          ? undefined
          : etagByClientRef.current.get(effectiveClientId);

      try {
        const response = await fetchDownloadTorrents(
          effectiveClientId || undefined,
          controller.signal,
          requestEtag
        );
        if (!mountedRef.current || controller.signal.aborted) return;
        if (
          !isOptimistic &&
          effectiveClientId !== authoritativeClientIdRef.current
        ) {
          return;
        }

        const resolvedClientId = response.client_id || effectiveClientId;
        if (
          isOptimistic &&
          discoveryStatusRef.current === "ready" &&
          authoritativeClientIdRef.current &&
          resolvedClientId !== authoritativeClientIdRef.current
        ) {
          shouldRefetchAuthoritative = true;
          return;
        }
        if (isOptimistic && discoveryStatusRef.current === "unconfigured") {
          return;
        }

        if (resolvedClientId) {
          if (response.etag) {
            etagByClientRef.current.set(resolvedClientId, response.etag);
          } else if (!response.notModified) {
            etagByClientRef.current.delete(resolvedClientId);
          }
        }

        hydratedClientIdRef.current = resolvedClientId || null;
        if (!response.notModified) {
          setTorrents((prev) => stabilizeTorrentList(prev, response.torrents));
          setTelemetry((prev) =>
            stabilizeTelemetry(prev, {
              freeSpaceBytes: response.free_space_bytes ?? null,
              downloadSpeed: response.download_speed ?? null,
              uploadSpeed: response.upload_speed ?? null,
              altSpeedEnabled: response.alt_speed_enabled ?? null,
            })
          );
        }
        setError(null);
        updateUnreachable(false);
        consecutiveFailuresRef.current = 0;
      } catch (err) {
        if (
          (err instanceof Error && err.name === "AbortError") ||
          controller.signal.aborted
        ) {
          return;
        }
        if (!mountedRef.current) return;
        if (
          !isOptimistic &&
          effectiveClientId !== authoritativeClientIdRef.current
        ) {
          return;
        }

        if (
          isOptimistic &&
          discoveryStatusRef.current === "loading" &&
          err instanceof ApiHttpError &&
          (err.status === 503 || err.status === 400)
        ) {
          return;
        }

        consecutiveFailuresRef.current += 1;
        const message =
          err instanceof Error
            ? err.message
            : "Unable to load active downloads";
        setError(message);
        updateUnreachable(true);
      } finally {
        if (controllerRef.current === controller) {
          controllerRef.current = null;
          inFlightRef.current = false;
          if (isOptimistic) {
            optimisticInFlightClientIdRef.current = null;
          }
          if (mountedRef.current) {
            setLoading(false);
            if (shouldRefetchAuthoritative) {
              void fetchQueueRef.current?.({ force: true });
            } else {
              scheduleNextPoll();
            }
          }
        }
      }
    },
    [
      clearScheduledPoll,
      clientId,
      hasRemoteClient,
      resetQueueState,
      scheduleNextPoll,
      updateUnreachable,
    ]
  );
  fetchQueueRef.current = fetchQueue;

  // Reset queue when switching to a different client (preserving matching optimistic hydration)
  useEffect(() => {
    if (clientId && hydratedClientIdRef.current === clientId) return;
    if (!clientId && discoveryStatus === "loading") return;
    resetQueueState();
  }, [clientId, discoveryStatus, resetQueueState]);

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
  }, [discoveryStatus, persistedClientId]);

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
        void fetchQueue({ manual: isDrawerOpenRef.current });
      }
    }

    const handleVisibilityChange = () => {
      if (shouldPoll() && !inFlightRef.current) {
        void fetchQueue();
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
    fetchQueue,
    hasRemoteClient,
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
        void fetchQueue();
      }
    } else if (!inFlightRef.current) {
      scheduleNextPoll();
    }
  }, [
    clearScheduledPoll,
    fetchQueue,
    isDrawerOpen,
    scheduleNextPoll,
    shouldPoll,
  ]);

  const liveStatusByHash = useMemo(
    () => buildLiveStatusByHash(torrents),
    [torrents]
  );

  const liveBadgeByHash = useMemo<ReadonlyMap<string, LiveStatusBadge>>(() => {
    const next = stabilizeLiveBadges(
      prevLiveBadgesRef.current,
      liveStatusByHash
    );
    prevLiveBadgesRef.current = next;
    return next;
  }, [liveStatusByHash]);

  const liveInfoHashes = useMemo(() => {
    const next = stabilizeLiveInfoHashes(
      prevLiveInfoHashesRef.current,
      liveStatusByHash
    );
    prevLiveInfoHashesRef.current = next;
    return next;
  }, [liveStatusByHash]);

  const downloadingCount = useMemo(
    () => torrents.filter((t) => isDownloadingQueueState(t.state)).length,
    [torrents]
  );

  const queueActions = useDownloadQueueActions({
    clientId,
    telemetry,
    setTelemetry,
    mountedRef,
    consecutiveFailuresRef,
    fetchQueue,
  });

  const refresh = useCallback(() => {
    updateUnreachable(false);
    consecutiveFailuresRef.current = 0;
    return fetchQueue({ manual: true, force: true });
  }, [fetchQueue, updateUnreachable]);

  return useMemo(
    () => ({
      torrents,
      telemetry,
      altSpeedPending: queueActions.altSpeedPending,
      loading,
      error,
      unreachable,
      liveStatusByHash,
      liveBadgeByHash,
      liveInfoHashes,
      downloadingCount,
      totalCount: torrents.length,
      actionPendingHashes: queueActions.actionPendingHashes,
      refresh,
      performAction: queueActions.performAction,
      performBulkAction: queueActions.performBulkAction,
      updateMetadata: queueActions.updateMetadata,
      toggleAltSpeed: queueActions.toggleAltSpeed,
    }),
    [
      downloadingCount,
      error,
      liveBadgeByHash,
      liveInfoHashes,
      liveStatusByHash,
      loading,
      queueActions.actionPendingHashes,
      queueActions.altSpeedPending,
      queueActions.performAction,
      queueActions.performBulkAction,
      queueActions.toggleAltSpeed,
      queueActions.updateMetadata,
      refresh,
      telemetry,
      torrents,
      unreachable,
    ]
  );
}
