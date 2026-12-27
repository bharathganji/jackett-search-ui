import {
  type DownloadSendItem,
  type DownloadSendResponse,
  MAX_DOWNLOAD_SEND_ITEMS,
  sendToDownloadClient,
} from "@/lib/api";

export interface RejectedRawLink {
  line: string;
  reason: string;
}

export interface ParsedRawDownloadLinks {
  items: DownloadSendItem[];
  rejected: RejectedRawLink[];
  truncatedCount: number;
}

function extractMagnetTitle(uri: string): string {
  try {
    const queryIdx = uri.indexOf("?");
    if (queryIdx === -1) return "Magnet link";
    const params = new URLSearchParams(uri.slice(queryIdx + 1));
    const dn = params.get("dn")?.trim();
    if (dn) return dn;
  } catch {
    // Ignore malformed query
  }
  return "Magnet link";
}

function isJackettDownloadUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    return url.pathname.includes("/dl/");
  } catch {
    return false;
  }
}

export function parseRawDownloadLinks(
  rawText: string,
  maxItems = MAX_DOWNLOAD_SEND_ITEMS
): ParsedRawDownloadLinks {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const items: DownloadSendItem[] = [];
  const rejected: RejectedRawLink[] = [];
  const seen = new Set<string>();
  let truncatedCount = 0;

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lower.startsWith("magnet:?")) {
      if (!/[?&]xt=urn:bt(?:ih|mh):/i.test(line)) {
        rejected.push({
          line,
          reason: "Magnet URI is missing a valid btih/btmh info hash",
        });
        continue;
      }
      if (seen.has(lower)) continue;
      seen.add(lower);
      if (items.length >= maxItems) {
        truncatedCount += 1;
        continue;
      }
      items.push({
        title: extractMagnetTitle(line),
        magnet_uri: line,
      });
      continue;
    }

    if (/^https?:\/\//i.test(line)) {
      if (!isJackettDownloadUrl(line)) {
        rejected.push({
          line,
          reason: "Only magnet: URIs and Jackett /dl/ URLs are supported",
        });
        continue;
      }
      if (seen.has(line)) continue;
      seen.add(line);
      if (items.length >= maxItems) {
        truncatedCount += 1;
        continue;
      }
      items.push({
        title: "Jackett torrent link",
        download_url: line,
      });
      continue;
    }

    rejected.push({
      line,
      reason: "Unsupported link format (expected magnet:? or Jackett /dl/ URL)",
    });
  }

  return { items, rejected, truncatedCount };
}

export interface SendRawLinksOptions {
  category?: string | undefined;
  savePath?: string | undefined;
  tags?: string[] | undefined;
  paused?: boolean | undefined;
}

export async function sendRawLinksToClient(
  clientId: string,
  items: DownloadSendItem[],
  options?: SendRawLinksOptions
): Promise<DownloadSendResponse> {
  return sendToDownloadClient({
    client_id: clientId,
    items,
    ...(options?.category ? { category: options.category } : {}),
    ...(options?.savePath ? { save_path: options.savePath } : {}),
    ...(options?.tags && options.tags.length > 0 ? { tags: options.tags } : {}),
    ...(options?.paused !== undefined ? { paused: options.paused } : {}),
  });
}
