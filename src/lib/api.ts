/**
 * Pure barrel module re-exporting shared API helpers and domain API modules.
 */

export { getApiBaseUrl, getApiHeaders, parseApiError } from "./apiClient";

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
  fetchDownloadTorrentDiagnostics,
  fetchDownloadTorrentFiles,
  updateDownloadTorrentFilesPriority,
  updateDownloadTorrentMetadata,
  type DownloadTorrentDiagnosticsResponse,
  type DownloadTorrentFileItem,
  type DownloadTorrentFilePriority,
  type DownloadTorrentFilesResponse,
  type DownloadTorrentFilesUpdateRequest,
  type DownloadTorrentFilesUpdateResponse,
  type DownloadTorrentMetadataRequest,
  type DownloadTorrentMetadataResponse,
  type DownloadTorrentTrackerItem,
  type DownloadTorrentTrackerStatus,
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
  type DownloadTorrentsFetchResult,
  type DownloadTorrentsNotModifiedResponse,
  type DownloadTorrentsResponse,
} from "./downloadClientApi";

export {
  setDownloadSpeedLimit,
  type DownloadSpeedLimitRequest,
  type DownloadSpeedLimitResponse,
} from "./downloadSpeedLimitApi";
