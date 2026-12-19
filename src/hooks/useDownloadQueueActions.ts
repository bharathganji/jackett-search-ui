import {
  type MutableRefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  type DownloadTorrentActionType,
  FetchTimeoutError,
  isAbortError,
  performDownloadTorrentAction,
  setDownloadSpeedLimit,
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

  useEffect(() => {
    setActionPendingHashes((prev) => (prev.size === 0 ? prev : new Set()));
    altSpeedControllerRef.current?.abort();
    altSpeedControllerRef.current = null;
    altSpeedPendingRef.current = false;
    setAltSpeedPending(false);

    return () => {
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

  return {
    altSpeedPending,
    actionPendingHashes,
    performAction,
    performBulkAction,
    toggleAltSpeed,
  };
}
