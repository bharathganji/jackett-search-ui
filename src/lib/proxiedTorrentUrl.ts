import { getApiBaseUrl } from "./apiClient";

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
