import { getApiBaseUrl, getApiHeaders, parseApiError } from "./apiClient";
import {
  DOWNLOAD_READ_TIMEOUT_MS,
  DOWNLOAD_WRITE_TIMEOUT_MS,
} from "./downloadClientApi";
import { ApiHttpError, fetchWithTimeout } from "./fetchWithTimeout";

export type DownloadTorrentFilePriority = 0 | 1 | 6 | 7;

export interface DownloadTorrentFileItem {
  index: number;
  path: string;
  size: number;
  progress: number;
  priority: DownloadTorrentFilePriority;
}

export interface DownloadTorrentFilesResponse {
  client_id: string;
  info_hash: string;
  files: DownloadTorrentFileItem[];
}

export interface DownloadTorrentFilesUpdateRequest {
  client_id?: string | null;
  hash: string;
  file_indices: number[];
  priority: DownloadTorrentFilePriority;
}

export interface DownloadTorrentFilesUpdateResponse {
  client_id: string;
  info_hash: string;
  file_indices: number[];
  priority: DownloadTorrentFilePriority;
  success: boolean;
}

export interface DownloadTorrentMetadataRequest {
  client_id?: string | null;
  hashes: string[];
  category?: string | null;
  add_tags?: string[] | null;
  remove_tags?: string[] | null;
  save_path?: string | null;
}

export interface DownloadTorrentMetadataResponse {
  client_id: string;
  hashes: string[];
  success: boolean;
}

function normalizePriority(value: unknown): DownloadTorrentFilePriority {
  if (value === 0 || value === 1 || value === 6 || value === 7) {
    return value;
  }
  return 1;
}

function finiteOrZero(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

export async function fetchDownloadTorrentFiles(
  hash: string,
  clientId?: string | null,
  signal?: AbortSignal
): Promise<DownloadTorrentFilesResponse> {
  const params = new URLSearchParams();
  params.set("hash", hash.trim());
  if (clientId && clientId.trim()) {
    params.set("client_id", clientId.trim());
  }
  const url = `${getApiBaseUrl()}/downloads/torrents/files?${params.toString()}`;
  const response = await fetchWithTimeout(url, {
    method: "GET",
    headers: getApiHeaders({ Accept: "application/json" }),
    signal: signal ?? null,
    timeoutMs: DOWNLOAD_READ_TIMEOUT_MS,
    timeoutMessage: "Request timed out while loading torrent files",
  });

  if (!response.ok) {
    const message = await parseApiError(response);
    throw new ApiHttpError(message, response.status);
  }

  const data: unknown = await response.json();
  if (!data || typeof data !== "object") {
    return { client_id: clientId ?? "", info_hash: hash, files: [] };
  }

  const record = data as Record<string, unknown>;
  const rawFiles = Array.isArray(record.files) ? record.files : [];
  const files: DownloadTorrentFileItem[] = rawFiles
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as Record<string, unknown>).path === "string"
    )
    .map((item, idx) => ({
      index:
        typeof item.index === "number" &&
        Number.isInteger(item.index) &&
        item.index >= 0
          ? item.index
          : idx,
      path: String(item.path),
      size: finiteOrZero(item.size),
      progress: Math.max(0, Math.min(1, finiteOrZero(item.progress))),
      priority: normalizePriority(item.priority),
    }));

  return {
    client_id:
      typeof record.client_id === "string"
        ? record.client_id
        : (clientId ?? ""),
    info_hash:
      typeof record.info_hash === "string" ? record.info_hash : hash.trim(),
    files,
  };
}

export async function updateDownloadTorrentFilesPriority(
  payload: DownloadTorrentFilesUpdateRequest,
  signal?: AbortSignal
): Promise<DownloadTorrentFilesUpdateResponse> {
  const url = `${getApiBaseUrl()}/downloads/torrents/files`;
  const response = await fetchWithTimeout(url, {
    method: "POST",
    headers: getApiHeaders({
      "Content-Type": "application/json",
      Accept: "application/json",
    }),
    body: JSON.stringify(payload),
    signal: signal ?? null,
    timeoutMs: DOWNLOAD_WRITE_TIMEOUT_MS,
    timeoutMessage: "Request timed out while updating torrent file priorities",
  });

  if (!response.ok) {
    const message = await parseApiError(response);
    throw new ApiHttpError(message, response.status);
  }

  return (await response.json()) as DownloadTorrentFilesUpdateResponse;
}

export async function updateDownloadTorrentMetadata(
  payload: DownloadTorrentMetadataRequest,
  signal?: AbortSignal
): Promise<DownloadTorrentMetadataResponse> {
  const url = `${getApiBaseUrl()}/downloads/torrents/metadata`;
  const response = await fetchWithTimeout(url, {
    method: "POST",
    headers: getApiHeaders({
      "Content-Type": "application/json",
      Accept: "application/json",
    }),
    body: JSON.stringify(payload),
    signal: signal ?? null,
    timeoutMs: DOWNLOAD_WRITE_TIMEOUT_MS,
    timeoutMessage: "Request timed out while updating torrent metadata",
  });

  if (!response.ok) {
    const message = await parseApiError(response);
    throw new ApiHttpError(message, response.status);
  }

  return (await response.json()) as DownloadTorrentMetadataResponse;
}
