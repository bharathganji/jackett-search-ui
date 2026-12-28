/**
 * Pure barrel module re-exporting shared API helpers and domain API modules.
 */

export { getApiBaseUrl, getApiHeaders, parseApiError } from "./apiClient";

export {
  ApiHttpError,
  FetchTimeoutError,
  isAbortError,
} from "./fetchWithTimeout";

export {
  fetchDownloadTorrentDiagnostics,
  fetchDownloadTorrentFiles,
  updateDownloadTorrentFilesPriority,
  updateDownloadTorrentMetadata,
  type DownloadTorrentDiagnosticsResponse,
  type DownloadTorrentFileItem,
  type DownloadTorrentFilePriority,
  type DownloadTorrentMetadataRequest,
  type DownloadTorrentTrackerStatus,
} from "./downloadQueueApi";

export { buildProxiedTorrentUrl } from "./proxiedTorrentUrl";

export {
  MAX_DOWNLOAD_SEND_ITEMS,
  fetchDownloadClients,
  fetchDownloadTorrents,
  performDownloadTorrentAction,
  sendToDownloadClient,
  type DownloadClientInfo,
  type DownloadSendItem,
  type DownloadSendItemResult,
  type DownloadSendRequest,
  type DownloadSendResponse,
  type DownloadTorrentActionResponse,
  type DownloadTorrentActionType,
  type DownloadTorrentItem,
} from "./downloadClientApi";

export { setDownloadSpeedLimit } from "./downloadSpeedLimitApi";
