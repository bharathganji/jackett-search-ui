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

export async function parseApiError(response: Response): Promise<string> {
  let detail: string | null = null;

  try {
    const text = await response.text();
    if (text.trim()) {
      try {
        const parsed: unknown = JSON.parse(text);
        detail = extractDetailFromJson(parsed);
      } catch {
        detail = text.trim();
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

  return `HTTP error! status: ${response.status}`;
}

export interface DownloadClientInfo {
  id: string;
  name: string;
  type: string;
  enabled: boolean;
  default?: boolean;
  categories?: string[];
  supports_paused?: boolean;
  supports_tags?: boolean;
}

export interface DownloadClientsResponse {
  clients: DownloadClientInfo[];
  default_client?: string | null;
}

export interface DownloadSendItem {
  title: string;
  magnet_uri?: string | null;
  download_url?: string | null;
}

export interface DownloadSendRequest {
  client_id?: string;
  category?: string;
  tags?: string[];
  paused?: boolean;
  items: DownloadSendItem[];
}

export interface DownloadSendItemResult {
  index: number;
  title: string;
  status: "queued" | "error" | string;
  error?: string | null;
}

export interface DownloadSendResponse {
  client_id: string;
  queued: number;
  failed: number;
  results: DownloadSendItemResult[];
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
      return { clients: [], default_client: null };
    }

    if (!response.ok) {
      return { clients: [], default_client: null };
    }

    const data: unknown = await response.json();
    if (!data || typeof data !== "object") {
      return { clients: [], default_client: null };
    }

    const record = data as Record<string, unknown>;
    const rawClients = Array.isArray(record.clients) ? record.clients : [];
    const clients: DownloadClientInfo[] = rawClients
      .filter(
        (c): c is Record<string, unknown> =>
          Boolean(c) &&
          typeof c === "object" &&
          typeof (c as Record<string, unknown>).id === "string" &&
          typeof (c as Record<string, unknown>).name === "string"
      )
      .map((c) => {
        const info: DownloadClientInfo = {
          id: String(c.id),
          name: String(c.name),
          type: typeof c.type === "string" ? c.type : "unknown",
          enabled: c.enabled !== false,
        };
        if (typeof c.default === "boolean") info.default = c.default;
        if (Array.isArray(c.categories)) {
          info.categories = c.categories.filter(
            (cat): cat is string =>
              typeof cat === "string" && cat.trim().length > 0
          );
        }
        if (typeof c.supports_paused === "boolean") {
          info.supports_paused = c.supports_paused;
        }
        if (typeof c.supports_tags === "boolean") {
          info.supports_tags = c.supports_tags;
        }
        return info;
      })
      .filter((c) => c.enabled);

    const defaultClient =
      typeof record.default_client === "string" && record.default_client.trim()
        ? record.default_client.trim()
        : (clients.find((c) => c.default)?.id ?? clients[0]?.id ?? null);

    return { clients, default_client: defaultClient };
  } catch {
    return { clients: [], default_client: null };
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
  title?: string | null
): string {
  const params = new URLSearchParams();
  params.set("url", downloadUrl);
  if (title && title.trim()) {
    params.set("title", title.trim());
  }
  return `${getApiBaseUrl()}/downloads/torrent?${params.toString()}`;
}
