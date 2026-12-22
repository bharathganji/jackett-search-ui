import { getApiBaseUrl, getApiHeaders, parseApiError } from "./apiClient";
import {
  finiteOrNull,
  isDownloadClientType,
  normalizeDownloadClientInfo,
  normalizeDownloadTorrentItem,
} from "./downloadClientNormalizers";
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
  free_space_bytes?: number | null | undefined;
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
  sequential_download?: boolean | null;
  first_last_piece_prio?: boolean | null;
  ratio_limit?: number | null;
  seeding_time_limit?: number | null;
  download_limit?: number | null;
  upload_limit?: number | null;
}

export interface DownloadSendRequest {
  client_id?: string | null;
  category?: string | null;
  tags?: string[] | null;
  paused?: boolean | null;
  save_path?: string | null;
  sequential_download?: boolean | null;
  first_last_piece_prio?: boolean | null;
  ratio_limit?: number | null;
  seeding_time_limit?: number | null;
  download_limit?: number | null;
  upload_limit?: number | null;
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
  sequential_download?: boolean | null;
  first_last_piece_prio?: boolean | null;
  ratio_limit?: number | null;
  seeding_time_limit?: number | null;
  download_limit?: number | null;
  upload_limit?: number | null;
}

export interface DownloadTorrentsResponse {
  notModified?: false;
  client_id: string;
  torrents: DownloadTorrentItem[];
  etag?: string | null | undefined;
  free_space_bytes?: number | null;
  download_speed?: number | null;
  upload_speed?: number | null;
  alt_speed_enabled?: boolean | null;
}

export interface DownloadTorrentsNotModifiedResponse {
  notModified: true;
  client_id: string;
  etag: string | null;
}

export type DownloadTorrentsFetchResult =
  DownloadTorrentsResponse | DownloadTorrentsNotModifiedResponse;

export type DownloadTorrentActionType =
  | "pause"
  | "resume"
  | "remove"
  | "recheck"
  | "reannounce"
  | "top_prio"
  | "toggle_sequential"
  | "toggle_first_last_prio";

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
      .map(normalizeDownloadClientInfo)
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

export async function fetchDownloadTorrents(
  clientId?: string | null,
  signal?: AbortSignal,
  etag?: string | null
): Promise<DownloadTorrentsFetchResult> {
  const params = new URLSearchParams();
  const trimmedClientId = clientId?.trim() ?? "";
  if (trimmedClientId) {
    params.set("client_id", trimmedClientId);
  }
  const qs = params.toString();
  const url = `${getApiBaseUrl()}/downloads/torrents${qs ? `?${qs}` : ""}`;
  const trimmedEtag = etag?.trim() ?? "";
  const response = await fetchWithTimeout(url, {
    method: "GET",
    headers: getApiHeaders({
      Accept: "application/json",
      ...(trimmedEtag ? { "If-None-Match": trimmedEtag } : {}),
    }),
    signal: signal ?? null,
    timeoutMs: DOWNLOAD_READ_TIMEOUT_MS,
    timeoutMessage: "Request timed out while fetching download queue",
  });

  const responseEtag = response.headers?.get("ETag")?.trim() || null;

  if (response.status === 304) {
    return {
      notModified: true,
      client_id: trimmedClientId,
      etag: responseEtag ?? (trimmedEtag || null),
    };
  }

  if (!response.ok) {
    const message = await parseApiError(response);
    throw new ApiHttpError(message, response.status);
  }

  const data: unknown = await response.json();
  if (!data || typeof data !== "object") {
    return {
      notModified: false,
      client_id: clientId ?? "",
      torrents: [],
      etag: responseEtag,
    };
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
    .map(normalizeDownloadTorrentItem);

  return {
    notModified: false,
    client_id:
      typeof record.client_id === "string"
        ? record.client_id
        : (clientId ?? ""),
    torrents,
    etag: responseEtag,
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
