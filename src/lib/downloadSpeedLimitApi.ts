import { getApiBaseUrl, getApiHeaders, parseApiError } from "./apiClient";
import { fetchWithTimeout } from "./fetchWithTimeout";

export const DOWNLOAD_SPEED_LIMIT_TIMEOUT_MS = 15_000;

export interface DownloadSpeedLimitRequest {
  client_id?: string | null;
  alt_speed_enabled?: boolean | null;
}

export interface DownloadSpeedLimitResponse {
  client_id: string;
  alt_speed_enabled: boolean;
}

export async function setDownloadSpeedLimit(
  payload: DownloadSpeedLimitRequest,
  signal?: AbortSignal
): Promise<DownloadSpeedLimitResponse> {
  const url = `${getApiBaseUrl()}/downloads/speed-limit`;
  const response = await fetchWithTimeout(url, {
    method: "POST",
    headers: getApiHeaders({
      "Content-Type": "application/json",
      Accept: "application/json",
    }),
    body: JSON.stringify(payload),
    signal: signal ?? null,
    timeoutMs: DOWNLOAD_SPEED_LIMIT_TIMEOUT_MS,
    timeoutMessage: "Request timed out while updating speed limit",
  });

  if (!response.ok) {
    const message = await parseApiError(response);
    throw new Error(message);
  }

  return (await response.json()) as DownloadSpeedLimitResponse;
}
