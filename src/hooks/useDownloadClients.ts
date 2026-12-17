import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  type DownloadClientInfo,
  type DownloadSendItem,
  type DownloadSendItemResult,
  type DownloadSendRequest,
  type DownloadSendResponse,
  MAX_DOWNLOAD_SEND_ITEMS,
  fetchDownloadClients,
  sendToDownloadClient,
} from "@/lib/api";
import {
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getRowId,
} from "@/lib/resultNormalizer";
import { toast } from "@/lib/toast";
import type { JackettSearchResult } from "@/types/search";

import { useAnnouncer } from "./useAnnouncer";
import { useLocalStorage } from "./usePersistentState";

interface DownloadClientPrefs {
  clientId: string;
  category: string;
  paused: boolean | null;
}

const DEFAULT_PREFS: DownloadClientPrefs = {
  clientId: "",
  category: "",
  paused: null,
};

function toDownloadSendItem(result: JackettSearchResult): DownloadSendItem {
  const magnet = getPrimaryMagnetUri(result);
  const downloadUrl = getPrimaryDownloadLink(result);
  const item: DownloadSendItem = {
    id: getRowId(result),
    title: result.Title,
  };
  if (magnet) item.magnet_uri = magnet;
  if (downloadUrl) item.download_url = downloadUrl;
  return item;
}

export function useDownloadClients() {
  const { announcePolite } = useAnnouncer();
  const [clients, setClients] = useState<DownloadClientInfo[]>([]);
  const [defaultClientId, setDefaultClientId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sendingKeys, setSendingKeys] = useState<Set<string>>(new Set());
  const [sentKeys, setSentKeys] = useState<Set<string>>(new Set());
  const [batchSending, setBatchSending] = useState(false);

  const [prefs, setPrefs] = useLocalStorage<DownloadClientPrefs>(
    "jackett-download-client-prefs",
    DEFAULT_PREFS
  );

  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const controller = new AbortController();

    fetchDownloadClients(controller.signal).then((res) => {
      if (!mountedRef.current) return;
      setClients(res.clients);
      setDefaultClientId(res.default_client_id ?? null);
      setLoading(false);
    });

    return () => {
      mountedRef.current = false;
      controller.abort();
    };
  }, []);

  const activeClient = useMemo<DownloadClientInfo | null>(() => {
    if (clients.length === 0) return null;
    if (prefs.clientId) {
      const match = clients.find((c) => c.id === prefs.clientId);
      if (match) return match;
    }
    if (defaultClientId) {
      const def = clients.find((c) => c.id === defaultClientId);
      if (def) return def;
    }
    return clients[0] ?? null;
  }, [clients, defaultClientId, prefs.clientId]);

  const effectivePaused = prefs.paused ?? activeClient?.default_paused ?? false;

  const setSelectedClientId = useCallback(
    (clientId: string) => {
      setPrefs((prev) => ({
        ...prev,
        clientId,
        category: "",
        paused: null,
      }));
    },
    [setPrefs]
  );

  const setCategory = useCallback(
    (category: string) => {
      setPrefs((prev) => ({ ...prev, category }));
    },
    [setPrefs]
  );

  const setPaused = useCallback(
    (paused: boolean) => {
      setPrefs((prev) => ({ ...prev, paused }));
    },
    [setPrefs]
  );

  const buildSendPayload = useCallback(
    (client: DownloadClientInfo, items: DownloadSendItem[]) => {
      const payload: DownloadSendRequest = {
        client_id: client.id,
        items,
      };
      if (client.supports_categories && prefs.category) {
        payload.category = prefs.category;
      }
      if (client.supports_paused && prefs.paused !== null) {
        payload.paused = prefs.paused;
      }
      return payload;
    },
    [prefs.category, prefs.paused]
  );

  const sendSingle = useCallback(
    async (
      result: JackettSearchResult,
      keyOverride?: string
    ): Promise<boolean> => {
      if (!activeClient) {
        toast.error("No download client is configured");
        return false;
      }

      const item = toDownloadSendItem(result);
      if (!item.magnet_uri && !item.download_url) {
        toast.error("No magnet or .torrent link available for this release");
        return false;
      }

      const key = keyOverride ?? getRowId(result);
      setSendingKeys((prev) => {
        const next = new Set(prev);
        next.add(key);
        return next;
      });

      try {
        const payload = buildSendPayload(activeClient, [item]);
        const response: DownloadSendResponse =
          await sendToDownloadClient(payload);

        if (response.queued > 0) {
          setSentKeys((prev) => {
            const next = new Set(prev);
            next.add(key);
            return next;
          });
          const msg = `Queued "${result.Title}" in ${activeClient.name}`;
          toast.success(msg);
          announcePolite(msg);
          return true;
        }

        const firstErr =
          response.results?.[0]?.error || "Download client rejected the item";
        toast.error(`Failed to send to ${activeClient.name}: ${firstErr}`);
        return false;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to send to client";
        toast.error(message);
        return false;
      } finally {
        if (mountedRef.current) {
          setSendingKeys((prev) => {
            const next = new Set(prev);
            next.delete(key);
            return next;
          });
        }
      }
    },
    [activeClient, announcePolite, buildSendPayload]
  );

  const sendBatch = useCallback(
    async (
      results: JackettSearchResult[]
    ): Promise<DownloadSendResponse | null> => {
      if (!activeClient) {
        toast.error("No download client is configured");
        return null;
      }
      if (results.length === 0) return null;

      const items = results
        .map(toDownloadSendItem)
        .filter((item) => Boolean(item.magnet_uri || item.download_url));

      if (items.length === 0) {
        toast.error("No magnet or .torrent links available in selected items");
        return null;
      }

      setBatchSending(true);
      try {
        let totalQueued = 0;
        let totalFailed = 0;
        const aggregatedResults: DownloadSendItemResult[] = [];
        let responseClientId = activeClient.id;

        for (
          let offset = 0;
          offset < items.length;
          offset += MAX_DOWNLOAD_SEND_ITEMS
        ) {
          const chunk = items.slice(offset, offset + MAX_DOWNLOAD_SEND_ITEMS);
          const payload = buildSendPayload(activeClient, chunk);
          const chunkResponse = await sendToDownloadClient(payload);
          responseClientId = chunkResponse.client_id || responseClientId;
          totalQueued += chunkResponse.queued;
          totalFailed += chunkResponse.failed;
          for (const itemResult of chunkResponse.results ?? []) {
            aggregatedResults.push({
              ...itemResult,
              index: itemResult.index + offset,
            });
          }
        }

        const response: DownloadSendResponse = {
          client_id: responseClientId,
          queued: totalQueued,
          failed: totalFailed,
          results: aggregatedResults,
        };

        if (response.queued > 0 && response.failed === 0) {
          const msg = `Queued ${response.queued} torrent${response.queued === 1 ? "" : "s"} in ${activeClient.name}`;
          toast.success(msg);
          announcePolite(msg);
        } else if (response.queued > 0 && response.failed > 0) {
          const msg = `Queued ${response.queued}, failed ${response.failed} in ${activeClient.name}`;
          toast.info(msg);
          announcePolite(msg);
        } else {
          const firstErr = response.results?.[0]?.error;
          const msg = firstErr
            ? `Failed to queue ${response.failed} item${response.failed === 1 ? "" : "s"}: ${firstErr}`
            : `Failed to queue ${response.failed} item${response.failed === 1 ? "" : "s"} in ${activeClient.name}`;
          toast.error(msg);
          announcePolite(msg);
        }
        return response;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to send batch to client";
        toast.error(message);
        return null;
      } finally {
        if (mountedRef.current) {
          setBatchSending(false);
        }
      }
    },
    [activeClient, announcePolite, buildSendPayload]
  );

  return {
    clients,
    activeClient,
    hasRemoteClient: clients.length > 0 && activeClient !== null,
    loading,
    selectedClientId: activeClient?.id ?? "",
    setSelectedClientId,
    category: prefs.category,
    setCategory,
    paused: effectivePaused,
    setPaused,
    sendingKeys,
    sentKeys,
    batchSending,
    sendSingle,
    sendBatch,
  };
}
