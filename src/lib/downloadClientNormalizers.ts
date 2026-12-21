import type {
  DownloadClientInfo,
  DownloadClientType,
  DownloadTorrentItem,
  DownloadTorrentState,
} from "./downloadClientApi";

export function isDownloadClientType(
  value: unknown
): value is DownloadClientType {
  return value === "qbittorrent" || value === "transmission";
}

export function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (entry): entry is string =>
      typeof entry === "string" && entry.trim().length > 0
  );
}

export function normalizeStringMap(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === "string" && k.trim()) {
      result[k] = v;
    }
  }
  return result;
}

const VALID_TORRENT_STATES = new Set<DownloadTorrentState>([
  "downloading",
  "seeding",
  "paused",
  "checking",
  "queued",
  "stalled",
  "error",
  "unknown",
]);

export function normalizeTorrentState(value: unknown): DownloadTorrentState {
  if (
    typeof value === "string" &&
    VALID_TORRENT_STATES.has(value as DownloadTorrentState)
  ) {
    return value as DownloadTorrentState;
  }
  return "unknown";
}

export function nonNegativeFiniteOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null;
}

export function finiteOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function boolOrNull(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

export function finiteOrZero(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export function normalizeDownloadClientInfo(
  raw: Record<string, unknown>
): DownloadClientInfo {
  const categories = normalizeStringArray(raw.categories);
  const defaultCategory =
    typeof raw.default_category === "string" && raw.default_category.trim()
      ? raw.default_category.trim()
      : null;

  const defaultSavePath =
    typeof raw.default_save_path === "string" && raw.default_save_path.trim()
      ? raw.default_save_path.trim()
      : null;

  const info: DownloadClientInfo = {
    id: String(raw.id),
    type: raw.type as DownloadClientType,
    name: String(raw.name),
    configured: raw.configured !== false && raw.enabled !== false,
    reachable: raw.reachable !== false,
    categories,
    category_save_paths: normalizeStringMap(raw.category_save_paths),
    available_tags: normalizeStringArray(raw.available_tags),
    default_save_path: defaultSavePath,
    default_category: defaultCategory,
    default_tags: normalizeStringArray(raw.default_tags),
    default_paused: raw.default_paused === true,
    supports_categories:
      typeof raw.supports_categories === "boolean"
        ? raw.supports_categories
        : categories.length > 0,
    supports_tags: raw.supports_tags === true,
    supports_paused: raw.supports_paused === true,
    supports_save_path: raw.supports_save_path === true,
  };
  if ("free_space_bytes" in raw) {
    info.free_space_bytes = nonNegativeFiniteOrNull(raw.free_space_bytes);
  }
  return info;
}

export function normalizeDownloadTorrentItem(
  item: Record<string, unknown>
): DownloadTorrentItem {
  return {
    info_hash: String(item.info_hash).trim().toLowerCase(),
    name: String(item.name),
    state: normalizeTorrentState(item.state),
    raw_state: typeof item.raw_state === "string" ? item.raw_state : null,
    progress: Math.max(0, Math.min(1, finiteOrZero(item.progress))),
    size: finiteOrZero(item.size),
    download_speed: finiteOrZero(item.download_speed),
    upload_speed: finiteOrZero(item.upload_speed),
    eta: finiteOrNull(item.eta),
    category:
      typeof item.category === "string" && item.category.trim()
        ? item.category.trim()
        : null,
    tags: normalizeStringArray(item.tags),
    save_path:
      typeof item.save_path === "string" && item.save_path.trim()
        ? item.save_path.trim()
        : null,
    ratio: finiteOrNull(item.ratio),
    seeding_time: finiteOrNull(item.seeding_time),
    num_seeds: finiteOrNull(item.num_seeds),
    num_leechs: finiteOrNull(item.num_leechs),
    added_on: finiteOrNull(item.added_on),
    error_message:
      typeof item.error_message === "string" && item.error_message.trim()
        ? item.error_message.trim()
        : null,
    sequential_download: boolOrNull(item.sequential_download),
    first_last_piece_prio: boolOrNull(item.first_last_piece_prio),
    ratio_limit: finiteOrNull(item.ratio_limit),
    seeding_time_limit: finiteOrNull(item.seeding_time_limit),
    download_limit: finiteOrNull(item.download_limit),
    upload_limit: finiteOrNull(item.upload_limit),
  };
}
