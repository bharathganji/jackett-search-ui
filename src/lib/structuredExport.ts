import { formatBytesCompact as formatSize } from "@/lib/formatSize";
import { getParsedRelease } from "@/lib/releaseParser";
import {
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
} from "@/lib/resultNormalizer";
import { parseSizeBytes } from "@/lib/sizeUtils";
import { toast } from "@/lib/toast";
import type { JackettSearchResult } from "@/types/search";

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = String(value);
  if (FORMULA_PREFIX_RE.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function formatEpisodeValue(
  episodeStart: number | null,
  episodeEnd: number | null
): string | number | null {
  if (episodeStart === null) return null;
  if (episodeEnd !== null && episodeEnd !== episodeStart) {
    return `${episodeStart}-${episodeEnd}`;
  }
  return episodeStart;
}

const CSV_HEADERS = [
  "Title",
  "Indexer",
  "Size",
  "SizeBytes",
  "Seeders",
  "Leechers",
  "PublishDate",
  "Quality",
  "Codec",
  "Source",
  "HDR",
  "Audio",
  "Season",
  "Episode",
  "ReleaseGroup",
  "Freeleech",
  "InfoHash",
  "MagnetUri",
  "DownloadLink",
  "Details",
] as const;

export function buildResultsCsv(items: readonly JackettSearchResult[]): string {
  const lines: string[] = [CSV_HEADERS.join(",")];
  for (const item of items) {
    const parsed = getParsedRelease(item);
    const sizeBytes = parseSizeBytes(item.Size);
    const episode = formatEpisodeValue(parsed.episodeStart, parsed.episodeEnd);
    const row = [
      item.Title,
      item.IndexerId,
      sizeBytes > 0 ? formatSize(sizeBytes) : String(item.Size ?? ""),
      sizeBytes > 0 ? sizeBytes : "",
      item.Seeders,
      item.Leechers ?? "",
      item.PublishDate ?? "",
      parsed.resolution ?? "",
      parsed.videoCodec ?? "",
      parsed.source ?? "",
      parsed.hdr.join(" "),
      parsed.audio ?? "",
      parsed.seasonNumber ?? "",
      episode ?? "",
      parsed.releaseGroup ?? "",
      item.DownloadVolumeFactor === 0 ? "true" : "false",
      item.InfoHash ?? "",
      getPrimaryMagnetUri(item) ?? "",
      getPrimaryDownloadLink(item) ?? "",
      item.Details ?? "",
    ];
    lines.push(row.map(sanitizeCsvCell).join(","));
  }
  return `${lines.join("\r\n")}\r\n`;
}

export function buildResultsJson(
  items: readonly JackettSearchResult[]
): string {
  const payload = items.map((item) => {
    const parsed = getParsedRelease(item);
    const sizeBytes = parseSizeBytes(item.Size);
    const episode = formatEpisodeValue(parsed.episodeStart, parsed.episodeEnd);
    return {
      title: item.Title,
      indexer: item.IndexerId,
      size: sizeBytes > 0 ? formatSize(sizeBytes) : String(item.Size ?? ""),
      sizeBytes: sizeBytes > 0 ? sizeBytes : null,
      seeders: item.Seeders,
      leechers: item.Leechers ?? null,
      publishDate: item.PublishDate ?? null,
      quality: parsed.resolution,
      codec: parsed.videoCodec,
      source: parsed.source,
      hdr: parsed.hdr,
      audio: parsed.audio,
      season: parsed.seasonNumber,
      episode,
      releaseGroup: parsed.releaseGroup,
      freeleech: item.DownloadVolumeFactor === 0,
      infoHash: item.InfoHash ?? null,
      magnetUri: getPrimaryMagnetUri(item) ?? null,
      downloadLink: getPrimaryDownloadLink(item) ?? null,
      details: item.Details ?? null,
      genres: item.Genres ?? [],
      tags: item.Tags ?? [],
    };
  });
  return `${JSON.stringify(payload, null, 2)}\n`;
}

function triggerBlobDownload(
  content: string,
  mimeType: string,
  filename: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportResultsCsv(
  items: readonly JackettSearchResult[],
  filename = "jackett-results.csv"
): void {
  if (items.length === 0) {
    toast.error("No results available to export");
    return;
  }
  const csv = buildResultsCsv(items);
  triggerBlobDownload(csv, "text/csv;charset=utf-8", filename);
  toast.success(
    `Exported ${items.length} result${items.length === 1 ? "" : "s"} to CSV`
  );
}

export function exportResultsJson(
  items: readonly JackettSearchResult[],
  filename = "jackett-results.json"
): void {
  if (items.length === 0) {
    toast.error("No results available to export");
    return;
  }
  const json = buildResultsJson(items);
  triggerBlobDownload(json, "application/json;charset=utf-8", filename);
  toast.success(
    `Exported ${items.length} result${items.length === 1 ? "" : "s"} to JSON`
  );
}
