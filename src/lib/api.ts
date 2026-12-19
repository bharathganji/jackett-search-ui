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

export {
  ApiHttpError,
  FetchTimeoutError,
  fetchWithTimeout,
  isAbortError,
  type FetchWithTimeoutOptions,
} from "./fetchWithTimeout";

export {
  buildFileTree,
  collectDescendantFileIndices,
  inspectTorrent,
  type FileTreeNode,
  type TorrentInspectExtensionItem,
  type TorrentInspectFileItem,
  type TorrentInspectResponse,
} from "./torrentInspectApi";

export {
  fetchDownloadTorrentFiles,
  updateDownloadTorrentFilesPriority,
  updateDownloadTorrentMetadata,
  type DownloadTorrentFileItem,
  type DownloadTorrentFilePriority,
  type DownloadTorrentFilesResponse,
  type DownloadTorrentFilesUpdateRequest,
  type DownloadTorrentFilesUpdateResponse,
  type DownloadTorrentMetadataRequest,
  type DownloadTorrentMetadataResponse,
} from "./downloadQueueApi";

export {
  buildCategoryLabelMap,
  buildDynamicCategoryGroups,
  testIndexer,
  type DynamicCategoryGroup,
  type DynamicCategoryOption,
} from "./indexerApi";

export {
  MAX_DOWNLOAD_SEND_ITEMS,
  buildProxiedTorrentUrl,
  fetchDownloadClients,
  fetchDownloadTorrents,
  performDownloadTorrentAction,
  sendToDownloadClient,
  type DownloadClientInfo,
  type DownloadClientType,
  type DownloadClientsFetchResult,
  type DownloadClientsResponse,
  type DownloadSendItem,
  type DownloadSendItemResult,
  type DownloadSendRequest,
  type DownloadSendResponse,
  type DownloadTorrentActionRequest,
  type DownloadTorrentActionResponse,
  type DownloadTorrentActionType,
  type DownloadTorrentItem,
  type DownloadTorrentState,
  type DownloadTorrentsResponse,
} from "./downloadClientApi";

export {
  setDownloadSpeedLimit,
  type DownloadSpeedLimitRequest,
  type DownloadSpeedLimitResponse,
} from "./downloadSpeedLimitApi";
