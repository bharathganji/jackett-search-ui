import { getApiBaseUrl, getApiHeaders, parseApiError } from "./apiClient";
import {
  ApiHttpError,
  FetchTimeoutError,
  fetchWithTimeout,
  isAbortError,
} from "./fetchWithTimeout";

export type DownloadClientType = "qbittorrent" | "transmission";

export const MAX_DOWNLOAD_SEND_ITEMS = 50;
export const DOWNLOAD_READ_TIMEOUT_MS = 15_000;
export const DOWNLOAD_WRITE_TIMEOUT_MS = 30_000;

export interface DownloadClientInfo {
  id: string;
  type: DownloadClientType;
  name: string;
  configured: boolean;
  reachable: boolean;
  categories: string[];
  category_save_paths: Record<string, string>;
  available_tags: string[];
  default_save_path: string | null;
  default_category: string | null;
  default_tags: string[];
  default_paused: boolean;
  supports_categories: boolean;
  supports_tags: boolean;
  supports_paused: boolean;
  supports_save_path: boolean;
}

export interface DownloadClientsResponse {
  clients: DownloadClientInfo[];
  default_client_id: string | null;
}

export type DownloadClientsFetchResult =
  | {
      status: "ok";
      clients: DownloadClientInfo[];
      default_client_id: string | null;
    }
  | {
      status: "unconfigured";
      clients: [];
      default_client_id: null;
    }
  | {
      status: "error";
      clients: [];
      default_client_id: null;
      error: string;
      httpStatus?: number;
    };

export interface DownloadSendItem {
  id?: string | null;
  title?: string | null;
  info_hash?: string | null;
  magnet_uri?: string | null;
  download_url?: string | null;
  category?: string | null;
  tags?: string[] | null;
  paused?: boolean | null;
  save_path?: string | null;
  unwanted_file_indices?: number[] | null;
}

export interface DownloadSendRequest {
  client_id?: string | null;
  category?: string | null;
  tags?: string[] | null;
  paused?: boolean | null;
  save_path?: string | null;
  items: DownloadSendItem[];
}

export interface DownloadSendItemResult {
  index: number;
  id: string | null;
  title: string | null;
  status: "queued" | "duplicate" | "failed";
  error: string | null;
}

export interface DownloadSendResponse {
  client_id: string;
  queued: number;
  duplicates?: number;
  failed: number;
  results: DownloadSendItemResult[];
}

export type DownloadTorrentState =
  | "downloading"
  | "seeding"
  | "paused"
  | "checking"
  | "queued"
  | "stalled"
  | "error"
  | "unknown";

export interface DownloadTorrentItem {
  info_hash: string;
  name: string;
  state: DownloadTorrentState;
  raw_state?: string | null;
  progress: number;
  size: number;
  download_speed: number;
  upload_speed: number;
  eta: number | null;
  category: string | null;
  tags: string[];
  save_path: string | null;
  ratio?: number | null;
  seeding_time?: number | null;
  num_seeds?: number | null;
  num_leechs?: number | null;
  added_on?: number | null;
  error_message?: string | null;
}

export interface DownloadTorrentsResponse {
  client_id: string;
  torrents: DownloadTorrentItem[];
  free_space_bytes?: number | null;
  download_speed?: number | null;
  upload_speed?: number | null;
  alt_speed_enabled?: boolean | null;
}

export type DownloadTorrentActionType =
  | "pause"
  | "resume"
  | "remove"
  | "recheck"
  | "reannounce"
  | "top_prio"
  | "toggle_sequential";

export interface DownloadTorrentActionRequest {
  client_id?: string | null;
  hashes: string[];
  action: DownloadTorrentActionType;
  delete_files?: boolean;
}

export interface DownloadTorrentActionResponse {
  client_id: string;
  action: DownloadTorrentActionType;
  hashes: string[];
  success: boolean;
}

function isDownloadClientType(value: unknown): value is DownloadClientType {
  return value === "qbittorrent" || value === "transmission";
}

function normalizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (entry): entry is string =>
      typeof entry === "string" && entry.trim().length > 0
  );
}

function normalizeStringMap(value: unknown): Record<string, string> {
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

function normalizeTorrentState(value: unknown): DownloadTorrentState {
  if (
    typeof value === "string" &&
    VALID_TORRENT_STATES.has(value as DownloadTorrentState)
  ) {
    return value as DownloadTorrentState;
  }
  return "unknown";
}

export async function fetchDownloadClients(
  signal?: AbortSignal
): Promise<DownloadClientsFetchResult> {
  const url = `${getApiBaseUrl()}/downloads/clients`;
  try {
    const response = await fetchWithTimeout(url, {
      method: "GET",
      headers: getApiHeaders({ Accept: "application/json" }),
      signal: signal ?? null,
      timeoutMs: DOWNLOAD_READ_TIMEOUT_MS,
      timeoutMessage: "Request timed out while loading download clients",
    });

    if (response.status === 404 || response.status === 501) {
      return { status: "unconfigured", clients: [], default_client_id: null };
    }

    if (!response.ok) {
      const message = await parseApiError(response);
      return {
        status: "error",
        clients: [],
        default_client_id: null,
        error: message,
        httpStatus: response.status,
      };
    }

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      return {
        status: "error",
        clients: [],
        default_client_id: null,
        error: "Invalid JSON response from download clients endpoint",
      };
    }

    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return {
        status: "error",
        clients: [],
        default_client_id: null,
        error: "Invalid response payload from download clients endpoint",
      };
    }

    const record = data as Record<string, unknown>;
    const rawClients = Array.isArray(record.clients) ? record.clients : [];
    const clients: DownloadClientInfo[] = rawClients
      .filter(
        (c): c is Record<string, unknown> =>
          Boolean(c) &&
          typeof c === "object" &&
          typeof (c as Record<string, unknown>).id === "string" &&
          typeof (c as Record<string, unknown>).name === "string" &&
          isDownloadClientType((c as Record<string, unknown>).type)
      )
      .map((c) => {
        const categories = normalizeStringArray(c.categories);
        const defaultCategory =
          typeof c.default_category === "string" && c.default_category.trim()
            ? c.default_category.trim()
            : null;

        const defaultSavePath =
          typeof c.default_save_path === "string" && c.default_save_path.trim()
            ? c.default_save_path.trim()
            : null;

        return {
          id: String(c.id),
          type: c.type as DownloadClientType,
          name: String(c.name),
          configured: c.configured !== false && c.enabled !== false,
          reachable: c.reachable !== false,
          categories,
          category_save_paths: normalizeStringMap(c.category_save_paths),
          available_tags: normalizeStringArray(c.available_tags),
          default_save_path: defaultSavePath,
          default_category: defaultCategory,
          default_tags: normalizeStringArray(c.default_tags),
          default_paused: c.default_paused === true,
          supports_categories:
            typeof c.supports_categories === "boolean"
              ? c.supports_categories
              : categories.length > 0,
          supports_tags: c.supports_tags === true,
          supports_paused: c.supports_paused === true,
          supports_save_path: c.supports_save_path === true,
        };
      })
      .filter((c) => c.configured);

    const rawDefaultClientId =
      typeof record.default_client_id === "string" &&
      record.default_client_id.trim()
        ? record.default_client_id.trim()
        : typeof record.default_client === "string" &&
            record.default_client.trim()
          ? record.default_client.trim()
          : null;
    const defaultClientId = rawDefaultClientId ?? clients[0]?.id ?? null;

    return { status: "ok", clients, default_client_id: defaultClientId };
  } catch (error) {
    if (
      signal?.aborted ||
      (isAbortError(error) && !(error instanceof FetchTimeoutError))
    ) {
      throw error;
    }
    const message =
      error instanceof Error && error.message
        ? error.message
        : "Failed to load download clients";
    return {
      status: "error",
      clients: [],
      default_client_id: null,
      error: message,
    };
  }
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function finiteOrZero(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export async function fetchDownloadTorrents(
  clientId?: string | null,
  signal?: AbortSignal
): Promise<DownloadTorrentsResponse> {
  const params = new URLSearchParams();
  if (clientId && clientId.trim()) {
    params.set("client_id", clientId.trim());
  }
  const qs = params.toString();
  const url = `${getApiBaseUrl()}/downloads/torrents${qs ? `?${qs}` : ""}`;
  const response = await fetchWithTimeout(url, {
    method: "GET",
    headers: getApiHeaders({ Accept: "application/json" }),
    signal: signal ?? null,
    timeoutMs: DOWNLOAD_READ_TIMEOUT_MS,
    timeoutMessage: "Request timed out while fetching download queue",
  });

  if (!response.ok) {
    const message = await parseApiError(response);
    throw new ApiHttpError(message, response.status);
  }

  const data: unknown = await response.json();
  if (!data || typeof data !== "object") {
    return { client_id: clientId ?? "", torrents: [] };
  }

  const record = data as Record<string, unknown>;
  const rawTorrents = Array.isArray(record.torrents) ? record.torrents : [];
  const torrents: DownloadTorrentItem[] = rawTorrents
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as Record<string, unknown>).info_hash === "string" &&
        typeof (item as Record<string, unknown>).name === "string"
    )
    .map((item) => ({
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
    }));

  return {
    client_id:
      typeof record.client_id === "string"
        ? record.client_id
        : (clientId ?? ""),
    torrents,
    free_space_bytes: finiteOrNull(record.free_space_bytes),
    download_speed: finiteOrNull(record.download_speed),
    upload_speed: finiteOrNull(record.upload_speed),
    alt_speed_enabled:
      typeof record.alt_speed_enabled === "boolean"
        ? record.alt_speed_enabled
        : null,
  };
}

export async function performDownloadTorrentAction(
  payload: DownloadTorrentActionRequest,
  signal?: AbortSignal
): Promise<DownloadTorrentActionResponse> {
  const url = `${getApiBaseUrl()}/downloads/torrents/action`;
  const response = await fetchWithTimeout(url, {
    method: "POST",
    headers: getApiHeaders({
      "Content-Type": "application/json",
      Accept: "application/json",
    }),
    body: JSON.stringify(payload),
    signal: signal ?? null,
    timeoutMs: DOWNLOAD_WRITE_TIMEOUT_MS,
    timeoutMessage: "Request timed out while performing torrent action",
  });

  if (!response.ok) {
    const message = await parseApiError(response);
    throw new ApiHttpError(message, response.status);
  }

  return (await response.json()) as DownloadTorrentActionResponse;
}

export async function sendToDownloadClient(
  payload: DownloadSendRequest,
  signal?: AbortSignal
): Promise<DownloadSendResponse> {
  const url = `${getApiBaseUrl()}/downloads/send`;
  const response = await fetchWithTimeout(url, {
    method: "POST",
    headers: getApiHeaders({
      "Content-Type": "application/json",
      Accept: "application/json",
    }),
    body: JSON.stringify(payload),
    signal: signal ?? null,
    timeoutMs: DOWNLOAD_WRITE_TIMEOUT_MS,
    timeoutMessage:
      "Request timed out while sending torrent to download client",
  });

  if (!response.ok) {
    const message = await parseApiError(response);
    throw new ApiHttpError(message, response.status);
  }

  return (await response.json()) as DownloadSendResponse;
}

export function buildProxiedTorrentUrl(
  downloadUrl: string,
  filename?: string | null
): string {
  const params = new URLSearchParams();
  params.set("url", downloadUrl);
  if (filename && filename.trim()) {
    params.set("filename", filename.trim());
  }
  return `${getApiBaseUrl()}/downloads/torrent?${params.toString()}`;
}
