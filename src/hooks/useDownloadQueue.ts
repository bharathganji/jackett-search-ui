import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  type DownloadTorrentItem,
  fetchDownloadTorrents,
  performDownloadTorrentAction,
} from "@/lib/api";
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

function areTagsEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function areTorrentItemsEqual(
  a: DownloadTorrentItem,
  b: DownloadTorrentItem
): boolean {
  return (
    a.info_hash === b.info_hash &&
    a.name === b.name &&
    a.state === b.state &&
    (a.raw_state ?? null) === (b.raw_state ?? null) &&
    a.progress === b.progress &&
    a.size === b.size &&
    a.download_speed === b.download_speed &&
    a.upload_speed === b.upload_speed &&
    a.eta === b.eta &&
    a.category === b.category &&
    a.save_path === b.save_path &&
    areTagsEqual(a.tags, b.tags)
  );
}

function stabilizeTorrentList(
  prev: DownloadTorrentItem[],
  next: DownloadTorrentItem[]
): DownloadTorrentItem[] {
  if (prev.length === next.length) {
    let allIdentical = true;
    for (let i = 0; i < prev.length; i += 1) {
      if (!areTorrentItemsEqual(prev[i]!, next[i]!)) {
        allIdentical = false;
        break;
      }
    }
    if (allIdentical) {
      return prev;
    }
  }

  if (prev.length === 0) {
    return next;
  }

  const prevByHash = new Map<string, DownloadTorrentItem>();
  for (const item of prev) {
    if (item.info_hash) {
      prevByHash.set(item.info_hash.toLowerCase(), item);
    }
  }

  return next.map((item) => {
    const existing = item.info_hash
      ? prevByHash.get(item.info_hash.toLowerCase())
      : undefined;
    if (existing && areTorrentItemsEqual(existing, item)) {
      return existing;
    }
    return item;
  });
}

export function useDownloadQueue({
  clientId,
  hasRemoteClient,
  isDrawerOpen,
}: UseDownloadQueueOptions) {
  const [torrents, setTorrents] = useState<DownloadTorrentItem[]>([]);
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
    () =>
      torrents.filter(
        (t) =>
          t.state === "downloading" ||
          t.state === "queued" ||
          t.state === "checking" ||
          t.state === "stalled"
      ).length,
    [torrents]
  );

  const performAction = useCallback(
    async (
      infoHash: string,
      action: "pause" | "resume" | "remove",
      deleteFiles: boolean = false
    ): Promise<boolean> => {
      if (!clientId || !infoHash) return false;
      const key = infoHash.toLowerCase();

      setActionPendingHashes((prev) => {
        const next = new Set(prev);
        next.add(key);
        return next;
      });

      try {
        await performDownloadTorrentAction({
          client_id: clientId,
          hashes: [infoHash],
          action,
          ...(action === "remove" ? { delete_files: deleteFiles } : {}),
        });

        const verb =
          action === "pause"
            ? "Paused"
            : action === "resume"
              ? "Resumed"
              : deleteFiles
                ? "Removed torrent and data"
                : "Removed torrent";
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
            next.delete(key);
            return next;
          });
        }
      }
    },
    [clientId, fetchQueue]
  );

  const refresh = useCallback(() => {
    updateUnreachable(false);
    consecutiveFailuresRef.current = 0;
    return fetchQueue({ manual: true, force: true });
  }, [fetchQueue, updateUnreachable]);

  return {
    torrents,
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
  };
}
