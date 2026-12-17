import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  type DownloadTorrentItem,
  fetchDownloadTorrents,
  performDownloadTorrentAction,
} from "@/lib/api";
import { toast } from "@/lib/toast";

const OPEN_POLL_INTERVAL_MS = 4000;
const CLOSED_POLL_INTERVAL_MS = 30000;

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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unreachable, setUnreachable] = useState(false);
  const [actionPendingHashes, setActionPendingHashes] = useState<Set<string>>(
    () => new Set()
  );

  const mountedRef = useRef(true);
  const controllerRef = useRef<AbortController | null>(null);

  const fetchQueue = useCallback(
    async (options?: { manual?: boolean }) => {
      if (!hasRemoteClient || !clientId) {
        setTorrents([]);
        setError(null);
        setUnreachable(false);
        return;
      }

      if (controllerRef.current) {
        controllerRef.current.abort();
      }
      const controller = new AbortController();
      controllerRef.current = controller;

      if (options?.manual) {
        setLoading(true);
      }

      try {
        const response = await fetchDownloadTorrents(
          clientId,
          controller.signal
        );
        if (!mountedRef.current || controller.signal.aborted) return;
        setTorrents(response.torrents);
        setError(null);
        setUnreachable(false);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        if (!mountedRef.current) return;
        const message =
          err instanceof Error
            ? err.message
            : "Unable to load active downloads";
        setError(message);
        setUnreachable(true);
      } finally {
        if (mountedRef.current && controllerRef.current === controller) {
          controllerRef.current = null;
          setLoading(false);
        }
      }
    },
    [clientId, hasRemoteClient]
  );

  // Reset queue when client changes
  useEffect(() => {
    setTorrents([]);
    setError(null);
    setUnreachable(false);
  }, [clientId]);

  // Initial fetch & adaptive polling loop (paused when document.hidden or unreachable while closed)
  useEffect(() => {
    mountedRef.current = true;
    if (!hasRemoteClient || !clientId) {
      return () => {
        mountedRef.current = false;
      };
    }

    const shouldPoll = () => {
      if (typeof document !== "undefined" && document.hidden) return false;
      if (unreachable && !isDrawerOpen) return false;
      return true;
    };

    if (shouldPoll()) {
      void fetchQueue({ manual: isDrawerOpen });
    }

    const intervalMs = isDrawerOpen
      ? OPEN_POLL_INTERVAL_MS
      : CLOSED_POLL_INTERVAL_MS;

    const timer = window.setInterval(() => {
      if (shouldPoll()) {
        void fetchQueue();
      }
    }, intervalMs);

    const handleVisibilityChange = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        void fetchQueue();
      }
    };

    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", handleVisibilityChange);
    }

    return () => {
      mountedRef.current = false;
      window.clearInterval(timer);
      if (typeof document !== "undefined") {
        document.removeEventListener(
          "visibilitychange",
          handleVisibilityChange
        );
      }
      if (controllerRef.current) {
        controllerRef.current.abort();
        controllerRef.current = null;
      }
    };
  }, [clientId, fetchQueue, hasRemoteClient, isDrawerOpen, unreachable]);

  const liveStatusByHash = useMemo(() => {
    const map = new Map<string, DownloadTorrentItem>();
    for (const item of torrents) {
      if (item.info_hash) {
        map.set(item.info_hash.toLowerCase(), item);
      }
    }
    return map;
  }, [torrents]);

  const liveInfoHashes = useMemo(
    () => new Set(liveStatusByHash.keys()),
    [liveStatusByHash]
  );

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
        await fetchQueue();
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
    setUnreachable(false);
    return fetchQueue({ manual: true });
  }, [fetchQueue]);

  return {
    torrents,
    loading,
    error,
    unreachable,
    liveStatusByHash,
    liveInfoHashes,
    downloadingCount,
    totalCount: torrents.length,
    actionPendingHashes,
    refresh,
    performAction,
  };
}
