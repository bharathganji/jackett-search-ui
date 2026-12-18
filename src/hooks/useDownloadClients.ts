import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  type DownloadClientInfo,
  type DownloadSendItem,
  type DownloadSendItemResult,
  type DownloadSendResponse,
  MAX_DOWNLOAD_SEND_ITEMS,
  fetchDownloadClients,
  sendToDownloadClient,
} from "@/lib/api";
import {
  type BatchSendOverride,
  type ClientRoutingRules,
  type DownloadRoutingRule,
  type DownloadSendOverride,
  applyItemDestinationOverrides,
  resolveBatchItemOverride,
} from "@/lib/downloadRouting";
import {
  appendSentKeys,
  buildDownloadSendPayload,
  buildPartialBatchFailure,
  buildSentKeysSet,
  getBatchSendFeedback,
  toDownloadSendItem,
} from "@/lib/downloadStatus";
import { getResultKey } from "@/lib/resultNormalizer";
import {
  DEFAULT_DOWNLOAD_CLIENT_PREFS,
  type DownloadClientPrefs,
  clearClientRoutingRules,
  mergeDownloadClientPrefs,
  sanitizeDownloadClientPrefs,
  updateClientRoutingRule,
} from "@/lib/storageSanitizers";
import { toast } from "@/lib/toast";
import type { JackettSearchResult } from "@/types/search";

import { useLocalStorage } from "./usePersistentState";

export const SENT_TORRENT_KEYS_STORAGE_KEY = "jackett-sent-torrent-keys";
const MAX_PERSISTED_SENT_KEYS = 500;

export type DownloadClientsStatus =
  "loading" | "ready" | "unconfigured" | "error";

const DEFAULT_PREFS = DEFAULT_DOWNLOAD_CLIENT_PREFS;
const EMPTY_CLIENT_RULES: ClientRoutingRules = {};

interface UseDownloadClientsOptions {
  liveInfoHashes?: ReadonlySet<string> | undefined;
  onAfterSend?: (() => void) | undefined;
}

export function useDownloadClients(options?: UseDownloadClientsOptions) {
  const liveInfoHashes = options?.liveInfoHashes;
  const onAfterSend = options?.onAfterSend;

  const [clients, setClients] = useState<DownloadClientInfo[]>([]);
  const [defaultClientId, setDefaultClientId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<DownloadClientsStatus>("loading");
  const [sendingKeys, setSendingKeys] = useState<Set<string>>(new Set());
  const [batchSending, setBatchSending] = useState(false);

  const [persistedSentKeys, setPersistedSentKeys] = useLocalStorage<string[]>(
    SENT_TORRENT_KEYS_STORAGE_KEY,
    []
  );

  const [prefs, setPrefs] = useLocalStorage<DownloadClientPrefs>(
    "jackett-download-client-prefs",
    DEFAULT_PREFS,
    { sanitize: sanitizeDownloadClientPrefs }
  );

  const mountedRef = useRef(true);
  const batchSendingRef = useRef(false);
  const clientsControllerRef = useRef<AbortController | null>(null);
  const onAfterSendRef = useRef(onAfterSend);
  onAfterSendRef.current = onAfterSend;

  const loadClients = useCallback(async (isRefresh: boolean) => {
    clientsControllerRef.current?.abort();
    const controller = new AbortController();
    clientsControllerRef.current = controller;
    if (isRefresh) setRefreshing(true);

    try {
      const res = await fetchDownloadClients(controller.signal);
      if (!mountedRef.current || controller.signal.aborted) return false;

      if (res.status === "ok") {
        setClients(res.clients);
        setDefaultClientId(res.default_client_id ?? null);
        setError(null);
        setStatus(res.clients.length > 0 ? "ready" : "unconfigured");
        return true;
      }
      if (res.status === "unconfigured") {
        setClients([]);
        setDefaultClientId(null);
        setError(null);
        setStatus("unconfigured");
        return true;
      }
      setError(res.error);
      setStatus("error");
      return false;
    } catch (err) {
      if (!mountedRef.current || controller.signal.aborted) return false;
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Failed to load download clients"
      );
      setStatus("error");
      return false;
    } finally {
      if (mountedRef.current && clientsControllerRef.current === controller) {
        clientsControllerRef.current = null;
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void loadClients(false);
    return () => {
      mountedRef.current = false;
      clientsControllerRef.current?.abort();
      clientsControllerRef.current = null;
    };
  }, [loadClients]);

  const refreshClients = useCallback(() => loadClients(true), [loadClients]);

  const activeClient = useMemo<DownloadClientInfo | null>(() => {
    if (clients.length === 0) return null;
    return (
      (prefs.clientId
        ? clients.find((c) => c.id === prefs.clientId)
        : undefined) ??
      (defaultClientId
        ? clients.find((c) => c.id === defaultClientId)
        : undefined) ??
      clients[0] ??
      null
    );
  }, [clients, defaultClientId, prefs.clientId]);

  const effectivePaused = prefs.paused ?? activeClient?.default_paused ?? false;
  const effectiveTags = useMemo(
    () =>
      Array.isArray(prefs.tags)
        ? prefs.tags
        : (activeClient?.default_tags ?? []),
    [activeClient?.default_tags, prefs.tags]
  );

  const savePath = typeof prefs.savePath === "string" ? prefs.savePath : "";
  const routingRulesByClient = useMemo(
    () => prefs.routingRules ?? {},
    [prefs.routingRules]
  );
  const activeRoutingRules = useMemo<ClientRoutingRules>(
    () =>
      activeClient
        ? (routingRulesByClient[activeClient.id] ?? EMPTY_CLIENT_RULES)
        : EMPTY_CLIENT_RULES,
    [activeClient, routingRulesByClient]
  );

  const sentKeys = useMemo(
    () => buildSentKeysSet(persistedSentKeys, liveInfoHashes),
    [liveInfoHashes, persistedSentKeys]
  );

  const recordSentKeys = useCallback(
    (keys: string[]) => {
      if (keys.length === 0) return;
      setPersistedSentKeys((prev) =>
        appendSentKeys(prev, keys, MAX_PERSISTED_SENT_KEYS)
      );
    },
    [setPersistedSentKeys]
  );

  const setSelectedClientId = useCallback(
    (clientId: string) =>
      setPrefs((prev) => ({
        ...DEFAULT_PREFS,
        clientId,
        routingRules: prev.routingRules ?? {},
      })),
    [setPrefs]
  );
  const setCategory = useCallback(
    (category: string) => setPrefs((p) => ({ ...p, category })),
    [setPrefs]
  );
  const setPaused = useCallback(
    (paused: boolean) => setPrefs((p) => ({ ...p, paused })),
    [setPrefs]
  );
  const setSavePath = useCallback(
    (nextSavePath: string) =>
      setPrefs((p) => ({ ...p, savePath: nextSavePath })),
    [setPrefs]
  );
  const setTags = useCallback(
    (tags: string[]) =>
      setPrefs((p) => ({
        ...p,
        tags: Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean))),
      })),
    [setPrefs]
  );

  const setRoutingRule = useCallback(
    (parentGroupId: number, rule: DownloadRoutingRule | null) => {
      const clientId = activeClient?.id;
      if (!clientId) return;
      setPrefs((prev) =>
        updateClientRoutingRule(prev, clientId, parentGroupId, rule)
      );
    },
    [activeClient?.id, setPrefs]
  );

  const clearRoutingRule = useCallback(
    (parentGroupId: number) => setRoutingRule(parentGroupId, null),
    [setRoutingRule]
  );

  const clearAllRoutingRules = useCallback(() => {
    const clientId = activeClient?.id;
    if (!clientId) return;
    setPrefs((prev) => clearClientRoutingRules(prev, clientId));
  }, [activeClient?.id, setPrefs]);

  const importDownloadClientPrefs = useCallback(
    (incoming: DownloadClientPrefs, mode: "merge" | "replace") => {
      setPrefs((prev) => mergeDownloadClientPrefs(prev, incoming, mode));
    },
    [setPrefs]
  );

  const buildSendPayload = useCallback(
    (client: DownloadClientInfo, items: DownloadSendItem[]) =>
      buildDownloadSendPayload(client, items, {
        category: prefs.category,
        paused: prefs.paused,
        tags: prefs.tags,
        savePath,
      }),
    [prefs.category, prefs.paused, prefs.tags, savePath]
  );

  const sendSingle = useCallback(
    async (
      result: JackettSearchResult,
      keyOverride?: string,
      sendOverride?: DownloadSendOverride
    ): Promise<boolean> => {
      if (!activeClient) {
        toast.error("No download client is configured");
        return false;
      }

      const baseItem = toDownloadSendItem(result);
      if (!baseItem.magnet_uri && !baseItem.download_url) {
        toast.error("No magnet or .torrent link available for this release");
        return false;
      }

      const item = applyItemDestinationOverrides({
        item: baseItem,
        result,
        client: activeClient,
        routingRules: activeRoutingRules,
        override: sendOverride,
      });

      const key = keyOverride ?? getResultKey(result);
      setSendingKeys((prev) => {
        const next = new Set(prev);
        next.add(key);
        return next;
      });

      try {
        const payload = buildSendPayload(activeClient, [item]);
        const response: DownloadSendResponse =
          await sendToDownloadClient(payload);

        const firstStatus = response.results?.[0]?.status;
        const isDuplicate =
          (response.duplicates ?? 0) > 0 || firstStatus === "duplicate";

        if (response.queued > 0) {
          recordSentKeys([key]);
          toast.success(`Queued "${result.Title}" in ${activeClient.name}`);
          onAfterSendRef.current?.();
          return true;
        }

        if (isDuplicate) {
          recordSentKeys([key]);
          toast.info(`Already in ${activeClient.name}: "${result.Title}"`);
          onAfterSendRef.current?.();
          return true;
        }

        const firstErr =
          response.results?.[0]?.error || "Download client rejected the item";
        toast.error(`Failed to send to ${activeClient.name}: ${firstErr}`);
        return false;
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to send to client"
        );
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
    [activeClient, activeRoutingRules, buildSendPayload, recordSentKeys]
  );

  const sendBatch = useCallback(
    async (
      results: JackettSearchResult[],
      batchOverride?: BatchSendOverride
    ): Promise<DownloadSendResponse | null> => {
      if (batchSendingRef.current || results.length === 0) return null;
      if (!activeClient) {
        toast.error("No download client is configured");
        return null;
      }

      const pairs = results
        .map((r) => ({
          result: r,
          item: applyItemDestinationOverrides({
            item: toDownloadSendItem(r),
            result: r,
            client: activeClient,
            routingRules: activeRoutingRules,
            override: resolveBatchItemOverride(r, batchOverride),
          }),
        }))
        .filter((pair) =>
          Boolean(pair.item.magnet_uri || pair.item.download_url)
        );
      if (pairs.length === 0) {
        toast.error("No magnet or .torrent links available in selected items");
        return null;
      }

      const items = pairs.map((p) => p.item);

      batchSendingRef.current = true;
      setBatchSending(true);
      let totalQueued = 0;
      let totalDuplicates = 0;
      let totalFailed = 0;
      const aggregatedResults: DownloadSendItemResult[] = [];
      let responseClientId = activeClient.id;
      let offset = 0;

      try {
        for (; offset < items.length; offset += MAX_DOWNLOAD_SEND_ITEMS) {
          const chunk = items.slice(offset, offset + MAX_DOWNLOAD_SEND_ITEMS);
          const payload = buildSendPayload(activeClient, chunk);
          const chunkResponse = await sendToDownloadClient(payload);
          responseClientId = chunkResponse.client_id || responseClientId;
          totalQueued += chunkResponse.queued;
          totalDuplicates += chunkResponse.duplicates ?? 0;
          totalFailed += chunkResponse.failed;
          const chunkSentKeys: string[] = [];
          for (const itemResult of chunkResponse.results ?? []) {
            const globalIndex = itemResult.index + offset;
            aggregatedResults.push({
              ...itemResult,
              index: globalIndex,
            });
            if (
              itemResult.status === "queued" ||
              itemResult.status === "duplicate"
            ) {
              const pair = pairs[globalIndex];
              if (pair) {
                chunkSentKeys.push(getResultKey(pair.result));
              }
            }
          }
          if (chunkSentKeys.length > 0) {
            recordSentKeys(chunkSentKeys);
          }
        }

        if (totalQueued > 0 || totalDuplicates > 0) {
          onAfterSendRef.current?.();
        }

        const response: DownloadSendResponse = {
          client_id: responseClientId,
          queued: totalQueued,
          duplicates: totalDuplicates,
          failed: totalFailed,
          results: aggregatedResults,
        };

        const feedback = getBatchSendFeedback(activeClient.name, response);
        toast[feedback.level](feedback.message);
        return response;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to send batch to client";
        if (totalQueued > 0 || totalDuplicates > 0) {
          onAfterSendRef.current?.();
          const partial = buildPartialBatchFailure(
            items,
            offset,
            message,
            responseClientId,
            totalQueued,
            totalDuplicates,
            totalFailed,
            aggregatedResults
          );
          const completed = totalQueued + totalDuplicates;
          toast.error(
            `Sent ${completed} item${completed === 1 ? "" : "s"} to ${activeClient.name}, but ${partial.failed} failed: ${message}`
          );
          return partial;
        }
        toast.error(message);
        return null;
      } finally {
        batchSendingRef.current = false;
        if (mountedRef.current) setBatchSending(false);
      }
    },
    [activeClient, activeRoutingRules, buildSendPayload, recordSentKeys]
  );

  return {
    clients,
    activeClient,
    hasRemoteClient: clients.length > 0 && activeClient !== null,
    loading,
    refreshing,
    error,
    status,
    refreshClients,
    persistedClientId: prefs.clientId,
    selectedClientId: activeClient?.id ?? "",
    setSelectedClientId,
    category: prefs.category,
    setCategory,
    paused: effectivePaused,
    setPaused,
    tags: effectiveTags,
    setTags,
    savePath,
    setSavePath,
    downloadClientPrefs: prefs,
    routingRulesByClient,
    activeRoutingRules,
    setRoutingRule,
    clearRoutingRule,
    clearAllRoutingRules,
    importDownloadClientPrefs,
    sendingKeys,
    sentKeys,
    batchSending,
    sendSingle,
    sendBatch,
  };
}
