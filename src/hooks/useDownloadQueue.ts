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
import {
  type FetchQueueOptions,
  useDownloadQueuePolling,
} from "./useDownloadQueuePolling";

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
  const unreachableRef = useRef(false);
  const consecutiveFailuresRef = useRef(0);
  const discoveryStatusRef = useRef<DownloadClientsStatus>(discoveryStatus);
  discoveryStatusRef.current = discoveryStatus;
  const authoritativeClientIdRef = useRef(clientId);
  authoritativeClientIdRef.current = clientId;
  const hydratedClientIdRef = useRef<string | null>(null);
  const optimisticInFlightClientIdRef = useRef<string | null>(null);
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

  const abortInFlight = useCallback(() => {
    if (!controllerRef.current) return;
    controllerRef.current.abort();
    controllerRef.current = null;
    inFlightRef.current = false;
    optimisticInFlightClientIdRef.current = null;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchQueueRef = useRef<
    ((options?: FetchQueueOptions) => Promise<void>) | null
  >(null);

  const { clearScheduledPoll, scheduleNextPoll } = useDownloadQueuePolling({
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
  });

  const fetchQueue = useCallback(
    async (options?: FetchQueueOptions) => {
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
        setError(
          err instanceof Error ? err.message : "Unable to load active downloads"
        );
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
