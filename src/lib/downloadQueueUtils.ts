import type {
  DownloadClientInfo,
  DownloadTorrentItem,
} from "./downloadClientApi";
import {
  type LiveStatusBadge,
  computeLiveStatusBadge,
} from "./liveStatusBadge";

export const QUEUE_CATEGORY_UNCATEGORIZED = "__uncategorized__";
export const QUEUE_TAG_UNTAGGED = "__untagged__";

export function formatEta(etaSeconds: number | null): string | null {
  if (etaSeconds === null || etaSeconds < 0 || etaSeconds >= 8640000) {
    return null;
  }
  if (etaSeconds < 60) return `${etaSeconds}s`;
  const mins = Math.floor(etaSeconds / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs < 24) return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `${days}d`;
}

export interface QueueFilterOptions {
  category?: string | undefined;
  tag?: string | undefined;
}

export interface DownloadQueueTelemetry {
  freeSpaceBytes: number | null;
  downloadSpeed: number | null;
  uploadSpeed: number | null;
  altSpeedEnabled: boolean | null;
}

export const EMPTY_DOWNLOAD_TELEMETRY: DownloadQueueTelemetry = {
  freeSpaceBytes: null,
  downloadSpeed: null,
  uploadSpeed: null,
  altSpeedEnabled: null,
};

function areTelemetryEqual(
  a: DownloadQueueTelemetry,
  b: DownloadQueueTelemetry
): boolean {
  return (
    a.freeSpaceBytes === b.freeSpaceBytes &&
    a.downloadSpeed === b.downloadSpeed &&
    a.uploadSpeed === b.uploadSpeed &&
    a.altSpeedEnabled === b.altSpeedEnabled
  );
}

export function stabilizeTelemetry(
  prev: DownloadQueueTelemetry,
  next: DownloadQueueTelemetry
): DownloadQueueTelemetry {
  return areTelemetryEqual(prev, next) ? prev : next;
}

export type QueueFilterTab =
  "all" | "downloading" | "seeding" | "paused" | "error";

export type QueueSortKey =
  | "added_desc"
  | "progress_desc"
  | "speed_desc"
  | "size_desc"
  | "ratio_desc"
  | "name_asc";

export function formatTransferSpeed(bytesPerSec: number): string {
  if (!bytesPerSec || bytesPerSec <= 0) return "0 B/s";
  if (bytesPerSec >= 1024 ** 2) {
    return `${(bytesPerSec / 1024 ** 2).toFixed(1)} MB/s`;
  }
  if (bytesPerSec >= 1024) {
    return `${(bytesPerSec / 1024).toFixed(0)} KB/s`;
  }
  return `${Math.round(bytesPerSec)} B/s`;
}

function areTagsEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export function areTorrentItemsEqual(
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
    (a.ratio ?? null) === (b.ratio ?? null) &&
    (a.seeding_time ?? null) === (b.seeding_time ?? null) &&
    (a.num_seeds ?? null) === (b.num_seeds ?? null) &&
    (a.num_leechs ?? null) === (b.num_leechs ?? null) &&
    (a.added_on ?? null) === (b.added_on ?? null) &&
    (a.error_message ?? null) === (b.error_message ?? null) &&
    (a.sequential_download ?? null) === (b.sequential_download ?? null) &&
    (a.first_last_piece_prio ?? null) === (b.first_last_piece_prio ?? null) &&
    (a.ratio_limit ?? null) === (b.ratio_limit ?? null) &&
    (a.seeding_time_limit ?? null) === (b.seeding_time_limit ?? null) &&
    (a.download_limit ?? null) === (b.download_limit ?? null) &&
    (a.upload_limit ?? null) === (b.upload_limit ?? null) &&
    areTagsEqual(a.tags, b.tags)
  );
}

export function stabilizeTorrentList(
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

export function stabilizeLiveBadges(
  prevBadges: Map<string, LiveStatusBadge>,
  liveStatusByHash: Map<string, DownloadTorrentItem>
): Map<string, LiveStatusBadge> {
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

  return allSame ? prevBadges : nextBadges;
}

export function buildLiveStatusByHash(
  torrents: readonly DownloadTorrentItem[]
): Map<string, DownloadTorrentItem> {
  const map = new Map<string, DownloadTorrentItem>();
  for (const item of torrents) {
    if (item.info_hash) map.set(item.info_hash.toLowerCase(), item);
  }
  return map;
}

export function stabilizeLiveInfoHashes(
  prev: Set<string>,
  liveStatusByHash: ReadonlyMap<string, DownloadTorrentItem>
): Set<string> {
  if (
    prev.size === liveStatusByHash.size &&
    Array.from(liveStatusByHash.keys()).every((hash) => prev.has(hash))
  ) {
    return prev;
  }
  return new Set(liveStatusByHash.keys());
}

export function isDownloadingQueueState(
  state: DownloadTorrentItem["state"]
): boolean {
  return (
    state === "downloading" ||
    state === "queued" ||
    state === "checking" ||
    state === "stalled"
  );
}

function isErrorQueueItem(item: DownloadTorrentItem): boolean {
  return item.state === "error" || Boolean(item.error_message?.trim());
}

export function countQueueTabs(torrents: readonly DownloadTorrentItem[]) {
  let downloading = 0;
  let seeding = 0;
  let paused = 0;
  let error = 0;
  for (const item of torrents) {
    if (isDownloadingQueueState(item.state)) {
      downloading++;
    } else if (item.state === "seeding") {
      seeding++;
    } else if (item.state === "paused") {
      paused++;
    }
    if (isErrorQueueItem(item)) {
      error++;
    }
  }
  return { all: torrents.length, downloading, seeding, paused, error };
}

export function collectQueueCategories(
  activeClient: DownloadClientInfo | undefined,
  torrents: readonly DownloadTorrentItem[]
): string[] {
  const seen = new Set<string>();
  for (const cat of activeClient?.categories ?? []) {
    const trimmed = cat.trim();
    if (trimmed) seen.add(trimmed);
  }
  for (const item of torrents) {
    const trimmed = item.category?.trim();
    if (trimmed) seen.add(trimmed);
  }
  return Array.from(seen).sort((a, b) => a.localeCompare(b));
}

export function collectQueueTags(
  activeClient: DownloadClientInfo | undefined,
  torrents: readonly DownloadTorrentItem[]
): string[] {
  const seen = new Set<string>();
  for (const tag of activeClient?.available_tags ?? []) {
    const trimmed = tag.trim();
    if (trimmed) seen.add(trimmed);
  }
  for (const item of torrents) {
    for (const tag of item.tags ?? []) {
      const trimmed = tag.trim();
      if (trimmed) seen.add(trimmed);
    }
  }
  return Array.from(seen).sort((a, b) => a.localeCompare(b));
}

const searchHaystackCache = new WeakMap<DownloadTorrentItem, string>();

function getSearchHaystack(item: DownloadTorrentItem): string {
  let cached = searchHaystackCache.get(item);
  if (cached === undefined) {
    cached =
      `${item.name} ${item.category ?? ""} ${item.tags.join(" ")}`.toLowerCase();
    searchHaystackCache.set(item, cached);
  }
  return cached;
}

function hasAnyNonEmptyTag(tags: readonly string[] | undefined): boolean {
  if (!tags || tags.length === 0) return false;
  for (let i = 0; i < tags.length; i++) {
    if (tags[i]!.trim().length > 0) return true;
  }
  return false;
}

function hasMatchingTag(
  tags: readonly string[] | undefined,
  targetTag: string
): boolean {
  if (!tags || tags.length === 0) return false;
  for (let i = 0; i < tags.length; i++) {
    if (tags[i]!.trim() === targetTag) return true;
  }
  return false;
}

export function isStaticQueueSortKey(sortKey: QueueSortKey): boolean {
  return (
    sortKey === "added_desc" ||
    sortKey === "size_desc" ||
    sortKey === "name_asc"
  );
}

function areStringArraysEqual(
  a: readonly string[] | undefined,
  b: readonly string[] | undefined
): boolean {
  const lenA = a?.length ?? 0;
  const lenB = b?.length ?? 0;
  if (lenA !== lenB) return false;
  for (let i = 0; i < lenA; i++) {
    if (a![i] !== b![i]) return false;
  }
  return true;
}

export function hasSameStaticQueueMetadata(
  prev: DownloadTorrentItem,
  next: DownloadTorrentItem
): boolean {
  if (prev === next) return true;
  return (
    prev.info_hash === next.info_hash &&
    prev.name === next.name &&
    prev.state === next.state &&
    prev.error_message === next.error_message &&
    prev.category === next.category &&
    prev.added_on === next.added_on &&
    prev.size === next.size &&
    areStringArraysEqual(prev.tags, next.tags)
  );
}

export function filterAndSortQueueTorrents(
  torrents: readonly DownloadTorrentItem[],
  tab: QueueFilterTab,
  searchQuery: string,
  sortKey: QueueSortKey,
  options?: QueueFilterOptions
): DownloadTorrentItem[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const categoryFilter = options?.category ?? "";
  const tagFilter = options?.tag ?? "";

  const filtered = torrents.filter((item) => {
    if (tab === "downloading" && !isDownloadingQueueState(item.state)) {
      return false;
    }
    if (tab === "seeding" && item.state !== "seeding") {
      return false;
    }
    if (tab === "paused" && item.state !== "paused") {
      return false;
    }
    if (tab === "error" && !isErrorQueueItem(item)) {
      return false;
    }
    if (categoryFilter) {
      const itemCategory = item.category?.trim() ?? "";
      if (categoryFilter === QUEUE_CATEGORY_UNCATEGORIZED) {
        if (itemCategory.length > 0) return false;
      } else if (itemCategory !== categoryFilter) {
        return false;
      }
    }
    if (tagFilter) {
      if (tagFilter === QUEUE_TAG_UNTAGGED) {
        if (hasAnyNonEmptyTag(item.tags)) return false;
      } else if (!hasMatchingTag(item.tags, tagFilter)) {
        return false;
      }
    }
    if (normalizedQuery) {
      if (!getSearchHaystack(item).includes(normalizedQuery)) return false;
    }
    return true;
  });

  if (sortKey === "added_desc") {
    return [...filtered].sort((a, b) => (b.added_on ?? 0) - (a.added_on ?? 0));
  }
  if (sortKey === "progress_desc") {
    return [...filtered].sort((a, b) => b.progress - a.progress);
  }
  if (sortKey === "speed_desc") {
    return [...filtered].sort(
      (a, b) =>
        b.download_speed + b.upload_speed - (a.download_speed + a.upload_speed)
    );
  }
  if (sortKey === "size_desc") {
    return [...filtered].sort((a, b) => b.size - a.size);
  }
  if (sortKey === "ratio_desc") {
    return [...filtered].sort((a, b) => (b.ratio ?? -1) - (a.ratio ?? -1));
  }
  return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
}
