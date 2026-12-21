import {
  type MutableRefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  type DownloadTorrentActionType,
  type DownloadTorrentMetadataRequest,
  FetchTimeoutError,
  isAbortError,
  performDownloadTorrentAction,
  setDownloadSpeedLimit,
  updateDownloadTorrentMetadata,
} from "@/lib/api";
import {
  type DownloadQueueTelemetry,
  stabilizeTelemetry,
} from "@/lib/downloadQueueUtils";
import { toast } from "@/lib/toast";

interface UseDownloadQueueActionsProps {
  clientId: string | null;
  telemetry: DownloadQueueTelemetry;
  setTelemetry: React.Dispatch<React.SetStateAction<DownloadQueueTelemetry>>;
  mountedRef: MutableRefObject<boolean>;
  consecutiveFailuresRef: MutableRefObject<number>;
  fetchQueue: (options?: {
    manual?: boolean;
    force?: boolean;
  }) => Promise<void>;
}

export function useDownloadQueueActions({
  clientId,
  telemetry,
  setTelemetry,
  mountedRef,
  consecutiveFailuresRef,
  fetchQueue,
}: UseDownloadQueueActionsProps) {
  const [altSpeedPending, setAltSpeedPending] = useState(false);
  const [actionPendingHashes, setActionPendingHashes] = useState<Set<string>>(
    () => new Set()
  );
  const altSpeedControllerRef = useRef<AbortController | null>(null);
  const altSpeedPendingRef = useRef(false);
  const activeClientIdRef = useRef<string | null>(clientId);
  activeClientIdRef.current = clientId;
  const actionControllersRef = useRef<Set<AbortController>>(new Set());

  useEffect(() => {
    const controllers = actionControllersRef.current;
    setActionPendingHashes((prev) => (prev.size === 0 ? prev : new Set()));
    for (const controller of controllers) {
      controller.abort();
    }
    controllers.clear();
    altSpeedControllerRef.current?.abort();
    altSpeedControllerRef.current = null;
    altSpeedPendingRef.current = false;
    setAltSpeedPending(false);

    return () => {
      for (const controller of controllers) {
        controller.abort();
      }
      controllers.clear();
      altSpeedControllerRef.current?.abort();
      altSpeedControllerRef.current = null;
      altSpeedPendingRef.current = false;
    };
  }, [clientId]);

  const performBulkAction = useCallback(
    async (
      hashes: string[],
      action: DownloadTorrentActionType,
      deleteFiles: boolean = false
    ): Promise<boolean> => {
      const cleaned = hashes.map((h) => h.trim()).filter(Boolean);
      const requestClientId = clientId;
      if (!requestClientId || cleaned.length === 0) return false;
      const keys = cleaned.map((h) => h.toLowerCase());
      const controller = new AbortController();
      actionControllersRef.current.add(controller);

      setActionPendingHashes((prev) => {
        const next = new Set(prev);
        for (const k of keys) next.add(k);
        return next;
      });

      const isStale = () =>
        !mountedRef.current ||
        controller.signal.aborted ||
        activeClientIdRef.current !== requestClientId;

      try {
        await performDownloadTorrentAction(
          {
            client_id: requestClientId,
            hashes: cleaned,
            action,
            ...(action === "remove" ? { delete_files: deleteFiles } : {}),
          },
          controller.signal
        );

        if (isStale()) return false;

        const suffix = cleaned.length > 1 ? ` (${cleaned.length})` : "";
        const verb =
          action === "pause"
            ? `Paused${suffix}`
            : action === "resume"
              ? `Resumed${suffix}`
              : action === "recheck"
                ? `Rechecking${suffix}`
                : action === "reannounce"
                  ? `Reannounced${suffix}`
                  : action === "top_prio"
                    ? `Moved to top of queue${suffix}`
                    : action === "toggle_sequential"
                      ? `Toggled sequential download${suffix}`
                      : action === "toggle_first_last_prio"
                        ? `Toggled first/last piece priority${suffix}`
                        : deleteFiles
                          ? `Removed torrent${cleaned.length > 1 ? "s" : ""} and data${suffix}`
                          : `Removed torrent${cleaned.length > 1 ? "s" : ""}${suffix}`;
        toast.success(verb);
        consecutiveFailuresRef.current = 0;
        await fetchQueue({ force: true });
        return true;
      } catch (err) {
        if (
          isStale() ||
          (isAbortError(err) && !(err instanceof FetchTimeoutError))
        ) {
          return false;
        }
        const message =
          err instanceof Error ? err.message : `Failed to ${action} torrent`;
        toast.error(message);
        return false;
      } finally {
        actionControllersRef.current.delete(controller);
        if (
          mountedRef.current &&
          activeClientIdRef.current === requestClientId
        ) {
          setActionPendingHashes((prev) => {
            const next = new Set(prev);
            for (const k of keys) next.delete(k);
            return next;
          });
        }
      }
    },
    [clientId, consecutiveFailuresRef, fetchQueue, mountedRef]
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
    if (!clientId || altSpeedPendingRef.current) return false;
    const controller = new AbortController();
    altSpeedControllerRef.current = controller;
    altSpeedPendingRef.current = true;
    setAltSpeedPending(true);
    try {
      const targetEnabled =
        telemetry.altSpeedEnabled === null ? null : !telemetry.altSpeedEnabled;
      const res = await setDownloadSpeedLimit(
        {
          client_id: clientId,
          alt_speed_enabled: targetEnabled,
        },
        controller.signal
      );
      if (
        !mountedRef.current ||
        controller.signal.aborted ||
        altSpeedControllerRef.current !== controller
      ) {
        return false;
      }
      setTelemetry((prev) =>
        stabilizeTelemetry(prev, {
          ...prev,
          altSpeedEnabled: res.alt_speed_enabled,
        })
      );
      toast.success(
        res.alt_speed_enabled
          ? "Alternative speed limits enabled"
          : "Alternative speed limits disabled"
      );
      return true;
    } catch (err) {
      if (
        !mountedRef.current ||
        controller.signal.aborted ||
        altSpeedControllerRef.current !== controller ||
        (isAbortError(err) && !(err instanceof FetchTimeoutError))
      ) {
        return false;
      }
      const message =
        err instanceof Error
          ? err.message
          : "Failed to toggle alternative speed limits";
      toast.error(message);
      return false;
    } finally {
      if (altSpeedControllerRef.current === controller) {
        altSpeedControllerRef.current = null;
        altSpeedPendingRef.current = false;
        if (mountedRef.current) {
          setAltSpeedPending(false);
        }
      }
    }
  }, [clientId, mountedRef, setTelemetry, telemetry.altSpeedEnabled]);

  const updateMetadata = useCallback(
    async (
      payload: Omit<DownloadTorrentMetadataRequest, "client_id">
    ): Promise<boolean> => {
      const cleaned = payload.hashes.map((h) => h.trim()).filter(Boolean);
      const requestClientId = clientId;
      if (!requestClientId || cleaned.length === 0) return false;
      const keys = cleaned.map((h) => h.toLowerCase());
      const controller = new AbortController();
      actionControllersRef.current.add(controller);

      setActionPendingHashes((prev) => {
        const next = new Set(prev);
        for (const k of keys) next.add(k);
        return next;
      });

      const isStale = () =>
        !mountedRef.current ||
        controller.signal.aborted ||
        activeClientIdRef.current !== requestClientId;

      try {
        await updateDownloadTorrentMetadata(
          {
            ...payload,
            client_id: requestClientId,
            hashes: cleaned,
          },
          controller.signal
        );
        if (isStale()) return false;
        const suffix = cleaned.length > 1 ? ` (${cleaned.length})` : "";
        toast.success(`Updated torrent settings${suffix}`);
        consecutiveFailuresRef.current = 0;
        await fetchQueue({ force: true });
        return true;
      } catch (err) {
        if (
          isStale() ||
          (isAbortError(err) && !(err instanceof FetchTimeoutError))
        ) {
          return false;
        }
        const message =
          err instanceof Error
            ? err.message
            : "Failed to update torrent settings";
        toast.error(message);
        return false;
      } finally {
        actionControllersRef.current.delete(controller);
        if (
          mountedRef.current &&
          activeClientIdRef.current === requestClientId
        ) {
          setActionPendingHashes((prev) => {
            const next = new Set(prev);
            for (const k of keys) next.delete(k);
            return next;
          });
        }
      }
    },
    [clientId, consecutiveFailuresRef, fetchQueue, mountedRef]
  );

  return {
    altSpeedPending,
    actionPendingHashes,
    performAction,
    performBulkAction,
    updateMetadata,
    toggleAltSpeed,
  };
}
