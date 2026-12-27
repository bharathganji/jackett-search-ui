import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  type DownloadClientInfo,
  type DownloadSendItem,
  type DownloadSendItemResult,
  type DownloadSendResponse,
  MAX_DOWNLOAD_SEND_ITEMS,
  sendToDownloadClient,
} from "@/lib/api";
import {
  type BatchSendOverride,
  type ClientRoutingRules,
  type DownloadSendOverride,
  type GlobalDownloadDestinationPrefs,
  applyItemDestinationOverrides,
  resolveBatchItemOverride,
} from "@/lib/downloadRouting";
import {
  appendSentKeys,
  buildDownloadSendPayload,
  buildPartialBatchFailure,
  buildSentKeysSet,
  collectChunkSentKeys,
  getBatchSendFeedback,
  toDownloadSendItem,
} from "@/lib/downloadStatus";
import { getResultKey } from "@/lib/resultNormalizer";
import { toast } from "@/lib/toast";
import type { JackettSearchResult } from "@/types/search";

import { useLocalStorage } from "./usePersistentState";

const SENT_TORRENT_KEYS_STORAGE_KEY = "jackett-sent-torrent-keys";
const MAX_PERSISTED_SENT_KEYS = 500;

export interface UseDownloadTorrentSenderOptions {
  activeClient: DownloadClientInfo | null;
  destinationPrefs: GlobalDownloadDestinationPrefs;
  activeRoutingRules: ClientRoutingRules;
  liveInfoHashes?: ReadonlySet<string> | undefined;
  onAfterSend?: (() => void) | undefined;
}

async function executeSingleTorrentSend(params: {
  activeClient: DownloadClientInfo;
  result: JackettSearchResult;
  key: string;
  item: DownloadSendItem;
  recordSentKeys: (keys: string[]) => void;
  onAfterSend?: (() => void) | undefined;
}): Promise<boolean> {
  const { activeClient, result, key, item, recordSentKeys, onAfterSend } =
    params;
  const payload = buildDownloadSendPayload(activeClient, [item]);
  const response: DownloadSendResponse = await sendToDownloadClient(payload);
  const firstStatus = response.results?.[0]?.status;
  const isDuplicate =
    (response.duplicates ?? 0) > 0 || firstStatus === "duplicate";

  if (response.queued > 0) {
    recordSentKeys([key]);
    toast.success(`Queued "${result.Title}" in ${activeClient.name}`);
    onAfterSend?.();
    return true;
  }
  if (isDuplicate) {
    recordSentKeys([key]);
    toast.info(`Already in ${activeClient.name}: "${result.Title}"`);
    onAfterSend?.();
    return true;
  }
  const firstErr =
    response.results?.[0]?.error || "Download client rejected the item";
  toast.error(`Failed to send to ${activeClient.name}: ${firstErr}`);
  return false;
}

async function executeBatchTorrentSend(params: {
  activeClient: DownloadClientInfo;
  pairs: Array<{ result: JackettSearchResult; item: DownloadSendItem }>;
  recordSentKeys: (keys: string[]) => void;
  onAfterSend?: (() => void) | undefined;
}): Promise<DownloadSendResponse | null> {
  const { activeClient, pairs, recordSentKeys, onAfterSend } = params;
  const items = pairs.map((p) => p.item);
  let totalQueued = 0;
  let totalDuplicates = 0;
  let totalFailed = 0;
  const aggregatedResults: DownloadSendItemResult[] = [];
  let responseClientId = activeClient.id;
  let offset = 0;

  try {
    for (; offset < items.length; offset += MAX_DOWNLOAD_SEND_ITEMS) {
      const chunk = items.slice(offset, offset + MAX_DOWNLOAD_SEND_ITEMS);
      const payload = buildDownloadSendPayload(activeClient, chunk);
      const chunkResponse = await sendToDownloadClient(payload);
      responseClientId = chunkResponse.client_id || responseClientId;
      totalQueued += chunkResponse.queued;
      totalDuplicates += chunkResponse.duplicates ?? 0;
      totalFailed += chunkResponse.failed;
      const chunkSentKeys = collectChunkSentKeys(
        chunkResponse.results,
        offset,
        pairs,
        aggregatedResults
      );
      if (chunkSentKeys.length > 0) recordSentKeys(chunkSentKeys);
    }

    if (totalQueued > 0 || totalDuplicates > 0) onAfterSend?.();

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
      onAfterSend?.();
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
  }
}

function buildBatchSendPairs(params: {
  results: JackettSearchResult[];
  client: DownloadClientInfo;
  prefs: GlobalDownloadDestinationPrefs;
  routingRules: ClientRoutingRules;
  batchOverride?: BatchSendOverride | undefined;
}) {
  return params.results
    .map((result) => ({
      result,
      item: applyItemDestinationOverrides({
        item: toDownloadSendItem(result),
        result,
        client: params.client,
        prefs: params.prefs,
        routingRules: params.routingRules,
        override: resolveBatchItemOverride(result, params.batchOverride),
      }),
    }))
    .filter((pair) => Boolean(pair.item.magnet_uri || pair.item.download_url));
}

function prepareSingleSendItem(params: {
  result: JackettSearchResult;
  client: DownloadClientInfo;
  prefs: GlobalDownloadDestinationPrefs;
  routingRules: ClientRoutingRules;
  sendOverride?: DownloadSendOverride | undefined;
}) {
  const baseItem = toDownloadSendItem(params.result);
  if (!baseItem.magnet_uri && !baseItem.download_url) {
    toast.error("No magnet or .torrent link available for this release");
    return null;
  }
  return applyItemDestinationOverrides({
    item: baseItem,
    result: params.result,
    client: params.client,
    prefs: params.prefs,
    routingRules: params.routingRules,
    override: params.sendOverride,
  });
}

function removeKeyFromSet(prev: Set<string>, key: string): Set<string> {
  const next = new Set(prev);
  next.delete(key);
  return next;
}

export function useDownloadTorrentSender({
  activeClient,
  destinationPrefs,
  activeRoutingRules,
  liveInfoHashes,
  onAfterSend,
}: UseDownloadTorrentSenderOptions) {
  const [sendingKeys, setSendingKeys] = useState<Set<string>>(new Set());
  const [batchSending, setBatchSending] = useState(false);

  const [persistedSentKeys, setPersistedSentKeys] = useLocalStorage<string[]>(
    SENT_TORRENT_KEYS_STORAGE_KEY,
    []
  );

  const mountedRef = useRef(true);
  const batchSendingRef = useRef(false);
  const onAfterSendRef = useRef(onAfterSend);
  onAfterSendRef.current = onAfterSend;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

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
      const item = prepareSingleSendItem({
        result,
        client: activeClient,
        prefs: destinationPrefs,
        routingRules: activeRoutingRules,
        sendOverride,
      });
      if (!item) return false;
      const key = keyOverride ?? getResultKey(result);
      setSendingKeys((prev) => new Set(prev).add(key));
      try {
        return await executeSingleTorrentSend({
          activeClient,
          result,
          key,
          item,
          recordSentKeys,
          onAfterSend: onAfterSendRef.current,
        });
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to send to client"
        );
        return false;
      } finally {
        if (mountedRef.current)
          setSendingKeys((prev) => removeKeyFromSet(prev, key));
      }
    },
    [activeClient, activeRoutingRules, destinationPrefs, recordSentKeys]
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
      const pairs = buildBatchSendPairs({
        results,
        client: activeClient,
        prefs: destinationPrefs,
        routingRules: activeRoutingRules,
        batchOverride,
      });
      if (pairs.length === 0) {
        toast.error("No magnet or .torrent links available in selected items");
        return null;
      }
      batchSendingRef.current = true;
      setBatchSending(true);
      try {
        return await executeBatchTorrentSend({
          activeClient,
          pairs,
          recordSentKeys,
          onAfterSend: onAfterSendRef.current,
        });
      } finally {
        batchSendingRef.current = false;
        if (mountedRef.current) setBatchSending(false);
      }
    },
    [activeClient, activeRoutingRules, destinationPrefs, recordSentKeys]
  );

  return { sendingKeys, sentKeys, batchSending, sendSingle, sendBatch };
}
