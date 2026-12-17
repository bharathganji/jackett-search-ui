import type { DownloadSendItem, DownloadTorrentItem } from "@/lib/api";
import {
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getRowId,
} from "@/lib/resultNormalizer";
import type { JackettSearchResult } from "@/types/search";

export function toDownloadSendItem(
  result: JackettSearchResult
): DownloadSendItem {
  const magnet = getPrimaryMagnetUri(result);
  const downloadUrl = getPrimaryDownloadLink(result);
  const item: DownloadSendItem = {
    id: getRowId(result),
    title: result.Title,
  };
  if (magnet) item.magnet_uri = magnet;
  if (downloadUrl) item.download_url = downloadUrl;
  if (result.InfoHash && result.InfoHash.trim()) {
    item.info_hash = result.InfoHash.trim().toLowerCase();
  }
  return item;
}

export interface LiveStatusBadge {
  label: string;
  tone: "info" | "success" | "muted";
  title: string;
}

export function computeLiveStatusBadge(
  item: DownloadTorrentItem
): LiveStatusBadge {
  const pct = Math.round(Math.max(0, Math.min(1, item.progress)) * 100);
  const state = item.state.toLowerCase();

  if (state === "downloading" || state === "checking") {
    return {
      label: `Downloading ${pct}%`,
      tone: "info",
      title: `${item.name} — Downloading (${pct}%)`,
    };
  }
  if (state === "seeding" || state === "completed") {
    return {
      label: "Seeding",
      tone: "success",
      title: `${item.name} — Seeding (100%)`,
    };
  }
  if (state === "paused") {
    return {
      label: pct < 100 ? `Paused ${pct}%` : "Paused",
      tone: "muted",
      title: `${item.name} — Paused (${pct}%)`,
    };
  }
  if (state === "queued") {
    return {
      label: "Queued",
      tone: "muted",
      title: `${item.name} — Queued (${pct}%)`,
    };
  }
  return {
    label: "In Client",
    tone: "muted",
    title: `${item.name} — ${item.state} (${pct}%)`,
  };
}

export function getLiveDownloadStatus(
  result: Pick<JackettSearchResult, "InfoHash">,
  liveStatusByHash?: ReadonlyMap<string, DownloadTorrentItem>
): LiveStatusBadge | null {
  const hash = result.InfoHash?.trim().toLowerCase();
  if (!hash || !liveStatusByHash) return null;
  const item = liveStatusByHash.get(hash);
  if (!item) return null;
  return computeLiveStatusBadge(item);
}
