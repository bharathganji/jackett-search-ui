import { getApiBaseUrl, getApiHeaders, parseApiError } from "./api";

export interface DownloadSpeedLimitRequest {
  client_id?: string | null;
  alt_speed_enabled?: boolean | null;
}

export interface DownloadSpeedLimitResponse {
  client_id: string;
  alt_speed_enabled: boolean;
}

export async function setDownloadSpeedLimit(
  payload: DownloadSpeedLimitRequest
): Promise<DownloadSpeedLimitResponse> {
  const url = `${getApiBaseUrl()}/downloads/speed-limit`;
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

  return (await response.json()) as DownloadSpeedLimitResponse;
}
