import type {
  DownloadClientInfo,
  DownloadSendItem,
  DownloadSendItemResult,
  DownloadSendRequest,
  DownloadSendResponse,
  DownloadTorrentItem,
} from "@/lib/api";
import {
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getResultKey,
  getRowId,
} from "@/lib/resultNormalizer";
import type { JackettSearchResult } from "@/types/search";

export function stabilizeLiveInfoHashesFromSources(
  prev: Set<string> | undefined,
  liveBadgeByHash?: ReadonlyMap<string, LiveStatusBadge>,
  liveQueueTorrents?: readonly DownloadTorrentItem[]
): Set<string> | undefined {
  const hashes =
    liveBadgeByHash && liveBadgeByHash.size > 0
      ? Array.from(liveBadgeByHash.keys())
      : (liveQueueTorrents ?? [])
          .map((item) => item.info_hash?.toLowerCase())
          .filter((h): h is string => Boolean(h));
  if (hashes.length === 0) return undefined;
  if (prev && prev.size === hashes.length && hashes.every((h) => prev.has(h))) {
    return prev;
  }
  return new Set(hashes);
}

export function collectChunkSentKeys(
  chunkResults: readonly DownloadSendItemResult[] | undefined,
  offset: number,
  pairs: readonly { result: JackettSearchResult }[],
  aggregatedResults: DownloadSendItemResult[]
): string[] {
  const sentKeys: string[] = [];
  for (const itemResult of chunkResults ?? []) {
    const globalIndex = itemResult.index + offset;
    aggregatedResults.push({ ...itemResult, index: globalIndex });
    if (itemResult.status === "queued" || itemResult.status === "duplicate") {
      const pair = pairs[globalIndex];
      if (pair) sentKeys.push(getResultKey(pair.result));
    }
  }
  return sentKeys;
}

export function toDownloadSendItem(
  result: JackettSearchResult
): DownloadSendItem {
  const magnet = getPrimaryMagnetUri(result);
  const downloadUrl = getPrimaryDownloadLink(result);
  const item: DownloadSendItem = {
    id: getRowId(result),
    title: result.Title,
  };
  if (magnet) item.magnet_uri = magnet;
  if (downloadUrl) item.download_url = downloadUrl;
  if (result.InfoHash && result.InfoHash.trim()) {
    item.info_hash = result.InfoHash.trim().toLowerCase();
  }
  return item;
}

export interface LiveStatusBadge {
  label: string;
  tone: "info" | "success" | "muted";
  title: string;
}

export function computeLiveStatusBadge(
  item: DownloadTorrentItem
): LiveStatusBadge {
  const pct = Math.round(Math.max(0, Math.min(1, item.progress)) * 100);
  const state = item.state.toLowerCase();

  if (state === "downloading" || state === "checking") {
    return {
      label: `Downloading ${pct}%`,
      tone: "info",
      title: `${item.name} — Downloading (${pct}%)`,
    };
  }
  if (state === "seeding" || state === "completed") {
    return {
      label: "Seeding",
      tone: "success",
      title: `${item.name} — Seeding (100%)`,
    };
  }
  if (state === "paused") {
    return {
      label: pct < 100 ? `Paused ${pct}%` : "Paused",
      tone: "muted",
      title: `${item.name} — Paused (${pct}%)`,
    };
  }
  if (state === "queued") {
    return {
      label: "Queued",
      tone: "muted",
      title: `${item.name} — Queued (${pct}%)`,
    };
  }
  return {
    label: "In Client",
    tone: "muted",
    title: `${item.name} — ${item.state} (${pct}%)`,
  };
}

export function getLiveDownloadStatus(
  result: Pick<JackettSearchResult, "InfoHash">,
  liveStatusByHash?: ReadonlyMap<string, DownloadTorrentItem>
): LiveStatusBadge | null {
  const hash = result.InfoHash?.trim().toLowerCase();
  if (!hash || !liveStatusByHash) return null;
  const item = liveStatusByHash.get(hash);
  if (!item) return null;
  return computeLiveStatusBadge(item);
}

export function resolveLiveDownloadStatus(
  result: Pick<JackettSearchResult, "InfoHash">,
  liveBadgeByHash?: ReadonlyMap<string, LiveStatusBadge>,
  liveStatusByHash?: ReadonlyMap<string, DownloadTorrentItem>
): LiveStatusBadge | null {
  if (liveBadgeByHash) {
    const hash = result.InfoHash?.trim().toLowerCase();
    return hash ? (liveBadgeByHash.get(hash) ?? null) : null;
  }
  return getLiveDownloadStatus(result, liveStatusByHash);
}

export function extractSucceededResultKeys(
  items: JackettSearchResult[],
  response: DownloadSendResponse | null | undefined
): Set<string> {
  const succeeded = new Set<string>();
  if (!response?.results?.length) return succeeded;
  const byRowId = new Map(items.map((r) => [getRowId(r), r]));
  for (const itemResult of response.results) {
    if (itemResult.status === "queued" || itemResult.status === "duplicate") {
      const match =
        (itemResult.id ? byRowId.get(itemResult.id) : undefined) ??
        items[itemResult.index];
      if (match) succeeded.add(getResultKey(match));
    }
  }
  return succeeded;
}

export function buildPartialBatchFailure(
  items: DownloadSendItem[],
  offset: number,
  message: string,
  responseClientId: string,
  totalQueued: number,
  totalDuplicates: number,
  totalFailed: number,
  aggregatedResults: DownloadSendItemResult[]
): DownloadSendResponse {
  let failed = totalFailed;
  for (let i = offset; i < items.length; i++) {
    const item = items[i];
    aggregatedResults.push({
      index: i,
      id: item?.id ?? null,
      title: item?.title ?? null,
      status: "failed",
      error: message,
    });
    failed += 1;
  }
  return {
    client_id: responseClientId,
    queued: totalQueued,
    duplicates: totalDuplicates,
    failed,
    results: aggregatedResults,
  };
}

export function buildDownloadSendPayload(
  client: DownloadClientInfo,
  items: DownloadSendItem[]
): DownloadSendRequest {
  return { client_id: client.id, items };
}

export function getBatchSendFeedback(
  clientName: string,
  response: DownloadSendResponse
): { level: "success" | "info" | "error"; message: string } {
  const { queued: totalQueued, failed: totalFailed } = response;
  const totalDuplicates = response.duplicates ?? 0;
  const plural = (n: number) => (n === 1 ? "" : "s");

  if (totalQueued > 0 && totalDuplicates === 0 && totalFailed === 0) {
    return {
      level: "success",
      message: `Queued ${totalQueued} torrent${plural(totalQueued)} in ${clientName}`,
    };
  }
  if (totalQueued === 0 && totalDuplicates > 0 && totalFailed === 0) {
    return {
      level: "info",
      message: `${totalDuplicates} torrent${plural(totalDuplicates)} already in ${clientName}`,
    };
  }
  if (totalQueued > 0 || totalDuplicates > 0) {
    const parts = [
      totalQueued > 0 ? `Queued ${totalQueued}` : null,
      totalDuplicates > 0 ? `${totalDuplicates} already in client` : null,
      totalFailed > 0 ? `${totalFailed} failed` : null,
    ].filter(Boolean);
    return { level: "info", message: `${parts.join(", ")} (${clientName})` };
  }
  const firstErr = response.results?.[0]?.error;
  return {
    level: "error",
    message: firstErr
      ? `Failed to queue ${totalFailed} item${plural(totalFailed)}: ${firstErr}`
      : `Failed to queue ${totalFailed} item${plural(totalFailed)} in ${clientName}`,
  };
}

export function buildSentKeysSet(
  persistedSentKeys: unknown,
  liveInfoHashes?: ReadonlySet<string>
): Set<string> {
  const merged = new Set<string>();
  if (Array.isArray(persistedSentKeys)) {
    for (const k of persistedSentKeys) {
      if (typeof k === "string" && k) merged.add(k);
    }
  }
  if (liveInfoHashes) {
    for (const hash of liveInfoHashes) {
      if (hash) merged.add(hash.toLowerCase());
    }
  }
  return merged;
}

export function appendSentKeys(
  prev: unknown,
  keys: string[],
  maxKeys: number
): string[] {
  const base = Array.isArray(prev) ? (prev as string[]) : [];
  const existing = new Set(base);
  const additions = keys.filter((k) => Boolean(k) && !existing.has(k));
  if (additions.length === 0) return base;
  return [...additions, ...base].slice(0, maxKeys);
}
