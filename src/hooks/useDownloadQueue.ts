import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  type DownloadTorrentActionType,
  type DownloadTorrentItem,
  fetchDownloadTorrents,
  performDownloadTorrentAction,
  setDownloadSpeedLimit,
} from "@/lib/api";
import {
  type DownloadQueueTelemetry,
  EMPTY_DOWNLOAD_TELEMETRY,
  isDownloadingQueueState,
  stabilizeTorrentList,
} from "@/lib/downloadQueueUtils";
import {
  type LiveStatusBadge,
  computeLiveStatusBadge,
} from "@/lib/downloadStatus";
import { toast } from "@/lib/toast";

const OPEN_POLL_INTERVAL_MS = 4000;
const CLOSED_POLL_INTERVAL_MS = 30000;
const MAX_BACKOFF_INTERVAL_MS = 30000;

interface UseDownloadQueueOptions {
  clientId: string;
  hasRemoteClient: boolean;
  isDrawerOpen: boolean;
}

export function useDownloadQueue({
  clientId,
  hasRemoteClient,
  isDrawerOpen,
}: UseDownloadQueueOptions) {
  const [torrents, setTorrents] = useState<DownloadTorrentItem[]>([]);
  const [telemetry, setTelemetry] = useState<DownloadQueueTelemetry>(
    EMPTY_DOWNLOAD_TELEMETRY
  );
  const [altSpeedPending, setAltSpeedPending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unreachable, setUnreachable] = useState(false);
  const [actionPendingHashes, setActionPendingHashes] = useState<Set<string>>(
    () => new Set()
  );

  const mountedRef = useRef(true);
  const controllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const unreachableRef = useRef(false);
  const consecutiveFailuresRef = useRef(0);
  const isDrawerOpenRef = useRef(isDrawerOpen);
  isDrawerOpenRef.current = isDrawerOpen;

  const prevLiveInfoHashesRef = useRef<Set<string>>(new Set());
  const prevLiveBadgesRef = useRef<Map<string, LiveStatusBadge>>(new Map());

  const updateUnreachable = useCallback((value: boolean) => {
    unreachableRef.current = value;
    setUnreachable(value);
  }, []);

  const clearScheduledPoll = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // Mount-only lifecycle effect so polling restarts never flip mountedRef
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const shouldPoll = useCallback(() => {
    if (!hasRemoteClient || !clientId) return false;
    if (typeof document !== "undefined" && document.hidden) return false;
    if (unreachableRef.current && !isDrawerOpenRef.current) return false;
    return true;
  }, [clientId, hasRemoteClient]);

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
    ((options?: { manual?: boolean; force?: boolean }) => Promise<void>) | null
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
    async (options?: { manual?: boolean; force?: boolean }) => {
      if (!hasRemoteClient || !clientId) {
        clearScheduledPoll();
        setTorrents((prev) => (prev.length === 0 ? prev : []));
        setError(null);
        updateUnreachable(false);
        consecutiveFailuresRef.current = 0;
        return;
      }

      if (!options?.manual && !options?.force && inFlightRef.current) {
        return;
      }

      clearScheduledPoll();

      if (options?.force && controllerRef.current) {
        controllerRef.current.abort();
      }

      const controller = new AbortController();
      controllerRef.current = controller;
      inFlightRef.current = true;

      if (options?.manual) {
        setLoading(true);
      }

      try {
        const response = await fetchDownloadTorrents(
          clientId,
          controller.signal
        );
        if (!mountedRef.current || controller.signal.aborted) return;
        setTorrents((prev) => stabilizeTorrentList(prev, response.torrents));
        setTelemetry({
          freeSpaceBytes: response.free_space_bytes ?? null,
          downloadSpeed: response.download_speed ?? null,
          uploadSpeed: response.upload_speed ?? null,
          altSpeedEnabled: response.alt_speed_enabled ?? null,
        });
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
          if (mountedRef.current) {
            setLoading(false);
            scheduleNextPoll();
          }
        }
      }
    },
    [
      clearScheduledPoll,
      clientId,
      hasRemoteClient,
      scheduleNextPoll,
      updateUnreachable,
    ]
  );
  fetchQueueRef.current = fetchQueue;

  // Reset queue when client changes
  useEffect(() => {
    setTorrents((prev) => (prev.length === 0 ? prev : []));
    setTelemetry(EMPTY_DOWNLOAD_TELEMETRY);
    setError(null);
    updateUnreachable(false);
    consecutiveFailuresRef.current = 0;
    setActionPendingHashes((prev) => (prev.size === 0 ? prev : new Set()));
  }, [clientId, updateUnreachable]);

  // Initial fetch & sequential post-completion polling loop
  useEffect(() => {
    if (!hasRemoteClient || !clientId) {
      clearScheduledPoll();
      if (controllerRef.current) {
        controllerRef.current.abort();
        controllerRef.current = null;
        inFlightRef.current = false;
      }
      return;
    }

    if (shouldPoll()) {
      void fetchQueue({ manual: isDrawerOpen });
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
      if (controllerRef.current) {
        controllerRef.current.abort();
        controllerRef.current = null;
        inFlightRef.current = false;
      }
    };
  }, [
    clearScheduledPoll,
    clientId,
    fetchQueue,
    hasRemoteClient,
    isDrawerOpen,
    shouldPoll,
  ]);

  const liveStatusByHash = useMemo(() => {
    const map = new Map<string, DownloadTorrentItem>();
    for (const item of torrents) {
      if (item.info_hash) {
        map.set(item.info_hash.toLowerCase(), item);
      }
    }
    return map;
  }, [torrents]);

  const liveBadgeByHash = useMemo<ReadonlyMap<string, LiveStatusBadge>>(() => {
    const prevBadges = prevLiveBadgesRef.current;
    const nextBadges = new Map<string, LiveStatusBadge>();
    let allSame = prevBadges.size === liveStatusByHash.size;

    for (const [hash, item] of liveStatusByHash.entries()) {
      const computed = computeLiveStatusBadge(item);
      const prev = prevBadges.get(hash);
      if (
        prev &&
        prev.label === computed.label &&
        prev.tone === computed.tone &&
        prev.title === computed.title
      ) {
        nextBadges.set(hash, prev);
      } else {
        nextBadges.set(hash, computed);
        allSame = false;
      }
    }

    if (allSame) {
      return prevBadges;
    }
    prevLiveBadgesRef.current = nextBadges;
    return nextBadges;
  }, [liveStatusByHash]);

  const liveInfoHashes = useMemo(() => {
    const prev = prevLiveInfoHashesRef.current;
    if (prev.size === liveStatusByHash.size) {
      let unchanged = true;
      for (const hash of liveStatusByHash.keys()) {
        if (!prev.has(hash)) {
          unchanged = false;
          break;
        }
      }
      if (unchanged) {
        return prev;
      }
    }
    const next = new Set(liveStatusByHash.keys());
    prevLiveInfoHashesRef.current = next;
    return next;
  }, [liveStatusByHash]);

  const downloadingCount = useMemo(
    () => torrents.filter((t) => isDownloadingQueueState(t.state)).length,
    [torrents]
  );

  const performBulkAction = useCallback(
    async (
      hashes: string[],
      action: DownloadTorrentActionType,
      deleteFiles: boolean = false
    ): Promise<boolean> => {
      const cleaned = hashes.map((h) => h.trim()).filter(Boolean);
      if (!clientId || cleaned.length === 0) return false;
      const keys = cleaned.map((h) => h.toLowerCase());

      setActionPendingHashes((prev) => {
        const next = new Set(prev);
        for (const k of keys) next.add(k);
        return next;
      });

      try {
        await performDownloadTorrentAction({
          client_id: clientId,
          hashes: cleaned,
          action,
          ...(action === "remove" ? { delete_files: deleteFiles } : {}),
        });

        const suffix = cleaned.length > 1 ? ` (${cleaned.length})` : "";
        const verb =
          action === "pause"
            ? `Paused${suffix}`
            : action === "resume"
              ? `Resumed${suffix}`
              : action === "recheck"
                ? `Rechecking${suffix}`
                : deleteFiles
                  ? `Removed torrent${cleaned.length > 1 ? "s" : ""} and data${suffix}`
                  : `Removed torrent${cleaned.length > 1 ? "s" : ""}${suffix}`;
        toast.success(verb);
        consecutiveFailuresRef.current = 0;
        await fetchQueue({ force: true });
        return true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : `Failed to ${action} torrent`;
        toast.error(message);
        return false;
      } finally {
        if (mountedRef.current) {
          setActionPendingHashes((prev) => {
            const next = new Set(prev);
            for (const k of keys) next.delete(k);
            return next;
          });
        }
      }
    },
    [clientId, fetchQueue]
  );

  const performAction = useCallback(
    (
      infoHash: string,
      action: DownloadTorrentActionType,
      deleteFiles: boolean = false
    ): Promise<boolean> => performBulkAction([infoHash], action, deleteFiles),
    [performBulkAction]
  );

  const toggleAltSpeed = useCallback(async (): Promise<boolean> => {
    if (!clientId || altSpeedPending) return false;
    setAltSpeedPending(true);
    try {
      const targetEnabled =
        telemetry.altSpeedEnabled === null ? null : !telemetry.altSpeedEnabled;
      const res = await setDownloadSpeedLimit({
        client_id: clientId,
        alt_speed_enabled: targetEnabled,
      });
      if (mountedRef.current) {
        setTelemetry((prev) => ({
          ...prev,
          altSpeedEnabled: res.alt_speed_enabled,
        }));
      }
      toast.success(
        res.alt_speed_enabled
          ? "Alternative speed limits enabled"
          : "Alternative speed limits disabled"
      );
      return true;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Failed to toggle alternative speed limits";
      toast.error(message);
      return false;
    } finally {
      if (mountedRef.current) {
        setAltSpeedPending(false);
      }
    }
  }, [altSpeedPending, clientId, telemetry.altSpeedEnabled]);

  const refresh = useCallback(() => {
    updateUnreachable(false);
    consecutiveFailuresRef.current = 0;
    return fetchQueue({ manual: true, force: true });
  }, [fetchQueue, updateUnreachable]);

  return {
    torrents,
    telemetry,
    altSpeedPending,
    loading,
    error,
    unreachable,
    liveStatusByHash,
    liveBadgeByHash,
    liveInfoHashes,
    downloadingCount,
    totalCount: torrents.length,
    actionPendingHashes,
    refresh,
    performAction,
    performBulkAction,
    toggleAltSpeed,
  };
}
