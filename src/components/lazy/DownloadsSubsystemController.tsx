import { memo, useCallback, useEffect, useMemo, useRef } from "react";

import { useDownloadsActions } from "@/contexts/DownloadsContext";
import { useDownloadClients } from "@/hooks/useDownloadClients";
import { useDownloadQueue } from "@/hooks/useDownloadQueue";
import type { DownloadRoutingContext } from "@/lib/downloadRouting";

export type DownloadClientsSnapshot = ReturnType<typeof useDownloadClients>;
export type DownloadQueueSnapshot = ReturnType<typeof useDownloadQueue>;

export interface DownloadsSubsystemSnapshot {
  downloadClientsState: DownloadClientsSnapshot;
  downloadQueueState: DownloadQueueSnapshot;
  downloadRouting: DownloadRoutingContext | undefined;
}

interface DownloadsSubsystemControllerProps {
  isDownloadsDrawerOpen: boolean;
  onSnapshot?: (snapshot: DownloadsSubsystemSnapshot) => void;
}

export const DownloadsSubsystemController = memo(
  function DownloadsSubsystemController({
    isDownloadsDrawerOpen,
    onSnapshot,
  }: DownloadsSubsystemControllerProps) {
    const downloadsActions = useDownloadsActions();
    const queueRefreshRef = useRef<(() => void) | null>(null);
    const handleAfterSend = useCallback(() => {
      queueRefreshRef.current?.();
    }, []);
    const rawDownloadClientsState = useDownloadClients({
      onAfterSend: handleAfterSend,
    });

    const downloadQueueState = useDownloadQueue({
      clientId: rawDownloadClientsState.selectedClientId,
      hasRemoteClient: rawDownloadClientsState.hasRemoteClient,
      isDrawerOpen: isDownloadsDrawerOpen,
      discoveryStatus: rawDownloadClientsState.status,
      persistedClientId: rawDownloadClientsState.persistedClientId,
    });

    queueRefreshRef.current = () => {
      void downloadQueueState.refresh();
    };

    const mergedSentKeys = useMemo(() => {
      const merged = new Set(rawDownloadClientsState.sentKeys);
      for (const hash of downloadQueueState.liveInfoHashes) {
        merged.add(hash);
      }
      return merged;
    }, [downloadQueueState.liveInfoHashes, rawDownloadClientsState.sentKeys]);

    const downloadClientsState = useMemo(
      () => ({
        ...rawDownloadClientsState,
        sentKeys: mergedSentKeys,
      }),
      [mergedSentKeys, rawDownloadClientsState]
    );

    const downloadRouting = useMemo<DownloadRoutingContext | undefined>(
      () =>
        downloadClientsState.activeClient
          ? {
              activeClient: downloadClientsState.activeClient,
              prefs: downloadClientsState.downloadClientPrefs,
              routingRules: downloadClientsState.activeRoutingRules,
            }
          : undefined,
      [
        downloadClientsState.activeClient,
        downloadClientsState.activeRoutingRules,
        downloadClientsState.downloadClientPrefs,
      ]
    );

    const freeSpaceBytes =
      downloadQueueState.telemetry.freeSpaceBytes ??
      downloadClientsState.activeClient?.free_space_bytes ??
      null;

    const clientsSlice = useMemo(
      () => ({
        downloadClientsState,
        downloadRouting,
      }),
      [downloadClientsState, downloadRouting]
    );

    useEffect(() => {
      downloadsActions?.publishClientsSlice(clientsSlice);
    }, [clientsSlice, downloadsActions]);

    useEffect(() => {
      downloadsActions?.publishFreeSpace(freeSpaceBytes);
    }, [downloadsActions, freeSpaceBytes]);

    useEffect(() => {
      downloadsActions?.publishQueueSlice(downloadQueueState);
    }, [downloadQueueState, downloadsActions]);

    const snapshot = useMemo<DownloadsSubsystemSnapshot>(
      () => ({
        downloadClientsState,
        downloadQueueState,
        downloadRouting,
      }),
      [downloadClientsState, downloadQueueState, downloadRouting]
    );

    useEffect(() => {
      onSnapshot?.(snapshot);
    }, [onSnapshot, snapshot]);

    return null;
  }
);
