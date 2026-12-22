import type { DownloadTorrentItem } from "@/lib/api";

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
