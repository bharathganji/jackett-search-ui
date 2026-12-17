/**
 * Shared API configuration and FastAPI error parsing.
 */

export function getApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_JACKETT_API_URL ?? "").trim();
  if (!raw) {
    return "/api";
  }
  return raw.replace(/\/+$/, "");
}

export function getApiHeaders(
  extraHeaders?: Record<string, string>
): Record<string, string> {
  return { ...extraHeaders };
}

function extractDetailFromJson(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const record = payload as Record<string, unknown>;
  const detail = record.detail;

  if (typeof detail === "string" && detail.trim()) {
    return detail.trim();
  }

  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => {
        if (typeof item === "string") return item.trim();
        if (item && typeof item === "object" && "msg" in item) {
          const msg = (item as { msg?: unknown }).msg;
          return typeof msg === "string" ? msg.trim() : "";
        }
        return "";
      })
      .filter(Boolean);
    if (messages.length > 0) {
      return messages.join("; ");
    }
  }

  if (typeof record.message === "string" && record.message.trim()) {
    return record.message.trim();
  }

  return null;
}

const MAX_PLAIN_TEXT_ERROR_LENGTH = 200;
const HTML_BODY_START_PATTERN = /^<(?:!doctype|html|head|body|title)\b/i;

function isHtmlErrorResponse(
  contentType: string | null,
  trimmedBody: string
): boolean {
  const lowerType = (contentType ?? "").toLowerCase();
  if (
    lowerType.includes("text/html") ||
    lowerType.includes("application/xhtml+xml")
  ) {
    return true;
  }
  return HTML_BODY_START_PATTERN.test(trimmedBody);
}

export async function parseApiError(response: Response): Promise<string> {
  let detail: string | null = null;

  try {
    const text = await response.text();
    const trimmed = text.trim();
    if (trimmed) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        detail = extractDetailFromJson(parsed);
      } catch {
        const contentType = response.headers?.get("Content-Type") ?? null;
        if (!isHtmlErrorResponse(contentType, trimmed)) {
          const normalized = trimmed.replace(/\s+/g, " ");
          detail =
            normalized.length > MAX_PLAIN_TEXT_ERROR_LENGTH
              ? `${normalized.slice(0, MAX_PLAIN_TEXT_ERROR_LENGTH - 1)}…`
              : normalized;
        }
      }
    }
  } catch {
    // Ignore body read errors and fall back to status text
  }

  if (response.status === 401) {
    return detail
      ? `Authentication failed (401): ${detail}`
      : "Authentication failed (401): Invalid or missing API token";
  }

  if (response.status === 403) {
    return detail
      ? `Access denied (403): ${detail}`
      : "Access denied (403): You do not have permission to access this resource";
  }

  if (response.status === 503) {
    return detail
      ? `Service unavailable (503): ${detail}`
      : "Service unavailable (503): Backend authentication or API proxy is not configured";
  }

  if (detail) {
    return detail;
  }

  if (response.status === 502) {
    return "Bad gateway (502): Upstream API service is unreachable";
  }

  if (response.status === 504) {
    return "Gateway timeout (504): Upstream API took too long to respond";
  }

  return `HTTP error! status: ${response.status}`;
}

export type DownloadClientType = "qbittorrent" | "transmission";

export const MAX_DOWNLOAD_SEND_ITEMS = 50;

export interface DownloadClientInfo {
  id: string;
  type: DownloadClientType;
  name: string;
  configured: boolean;
  reachable: boolean;
  categories: string[];
  default_category: string | null;
  default_tags: string[];
  default_paused: boolean;
  supports_categories: boolean;
  supports_tags: boolean;
  supports_paused: boolean;
}

export interface DownloadClientsResponse {
  clients: DownloadClientInfo[];
  default_client_id: string | null;
}

export interface DownloadSendItem {
  id?: string | null;
  title?: string | null;
  magnet_uri?: string | null;
  download_url?: string | null;
}

export interface DownloadSendRequest {
  client_id?: string | null;
  category?: string | null;
  tags?: string[] | null;
  paused?: boolean | null;
  items: DownloadSendItem[];
}

export interface DownloadSendItemResult {
  index: number;
  id: string | null;
  title: string | null;
  status: "queued" | "failed";
  error: string | null;
}

export interface DownloadSendResponse {
  client_id: string;
  queued: number;
  failed: number;
  results: DownloadSendItemResult[];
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

export async function fetchDownloadClients(
  signal?: AbortSignal
): Promise<DownloadClientsResponse> {
  const url = `${getApiBaseUrl()}/downloads/clients`;
  try {
    const response = await fetch(url, {
      method: "GET",
      headers: getApiHeaders({ Accept: "application/json" }),
      signal: signal ?? null,
    });

    if (response.status === 404 || response.status === 501) {
      return { clients: [], default_client_id: null };
    }

    if (!response.ok) {
      return { clients: [], default_client_id: null };
    }

    const data: unknown = await response.json();
    if (!data || typeof data !== "object") {
      return { clients: [], default_client_id: null };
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

        return {
          id: String(c.id),
          type: c.type as DownloadClientType,
          name: String(c.name),
          configured: c.configured !== false && c.enabled !== false,
          reachable: c.reachable !== false,
          categories,
          default_category: defaultCategory,
          default_tags: normalizeStringArray(c.default_tags),
          default_paused: c.default_paused === true,
          supports_categories:
            typeof c.supports_categories === "boolean"
              ? c.supports_categories
              : categories.length > 0,
          supports_tags: c.supports_tags === true,
          supports_paused: c.supports_paused === true,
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

    return { clients, default_client_id: defaultClientId };
  } catch {
    return { clients: [], default_client_id: null };
  }
}

export async function sendToDownloadClient(
  payload: DownloadSendRequest
): Promise<DownloadSendResponse> {
  const url = `${getApiBaseUrl()}/downloads/send`;
  const response = await fetch(url, {
    method: "POST",
    headers: getApiHeaders({
      "Content-Type": "application/json",
      Accept: "application/json",
    }),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const message = await parseApiError(response);
    throw new Error(message);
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
