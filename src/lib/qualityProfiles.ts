import type { JackettSearchResult, QualityPresetId } from "@/types/search";

import { getParsedRelease } from "./releaseParser";
import { parseSizeBytes } from "./searchUtils";

export interface QualityPresetOption {
  id: QualityPresetId;
  label: string;
  shortLabel: string;
  description: string;
}

export const QUALITY_PRESETS: readonly QualityPresetOption[] = [
  {
    id: "balanced_1080p",
    label: "Balanced 1080p",
    shortLabel: "Balanced 1080p",
    description:
      "Prefers well-seeded 1080p BluRay/WEB-DL releases of moderate size",
  },
  {
    id: "4k_hdr",
    label: "4K HDR",
    shortLabel: "4K HDR",
    description:
      "Prioritizes 2160p, DV/HDR10+/HDR, REMUX/BluRay, and Atmos/TrueHD",
  },
  {
    id: "small_hevc",
    label: "Small HEVC",
    shortLabel: "Small HEVC",
    description:
      "Favors compact HEVC/AV1 encodes under 4 GB with healthy seeds",
  },
  {
    id: "freeleech_first",
    label: "Freeleech First",
    shortLabel: "Freeleech",
    description:
      "Ranks Freeleech and half-leech releases ahead of standard ratio torrents",
  },
] as const;

export const DEFAULT_QUALITY_PRESET: QualityPresetId = "balanced_1080p";

export const VALID_QUALITY_PRESETS = new Set<QualityPresetId>(
  QUALITY_PRESETS.map((p) => p.id)
);

export function isValidQualityPreset(value: unknown): value is QualityPresetId {
  return (
    typeof value === "string" &&
    VALID_QUALITY_PRESETS.has(value as QualityPresetId)
  );
}

export function compareByQualityPreset(
  a: JackettSearchResult,
  b: JackettSearchResult,
  preset: QualityPresetId,
  direction: "asc" | "desc" = "desc"
): number {
  const diff =
    scoreResultForQualityPreset(b, preset) -
    scoreResultForQualityPreset(a, preset);
  if (diff !== 0) return direction === "asc" ? -diff : diff;
  const seedDiff = (Number(b.Seeders) || 0) - (Number(a.Seeders) || 0);
  return direction === "asc" ? -seedDiff : seedDiff;
}

/**
 * Sorts search results by quality preset in O(N) score evaluations by precomputing
 * each item's score once before running Array.prototype.sort.
 */
export function sortByQualityPreset(
  results: JackettSearchResult[],
  preset: QualityPresetId,
  direction: "asc" | "desc" = "desc"
): JackettSearchResult[] {
  if (results.length < 2) {
    return [...results];
  }

  const decorated = results.map((item) => ({
    item,
    score: scoreResultForQualityPreset(item, preset),
    seeders: Number(item.Seeders) || 0,
  }));

  decorated.sort((a, b) => {
    const diff = b.score - a.score;
    if (diff !== 0) return direction === "asc" ? -diff : diff;
    const seedDiff = b.seeders - a.seeders;
    return direction === "asc" ? -seedDiff : seedDiff;
  });

  return decorated.map((entry) => entry.item);
}

const BYTES_PER_GB = 1024 ** 3;

function getSeederScore(seeders: number): number {
  if (seeders <= 0) return -40;
  return Math.min(28, Math.log10(seeders + 1) * 12);
}

/**
 * Computes a deterministic Best Match quality score for a torrent result under the chosen preset.
 */
export function scoreResultForQualityPreset(
  result: JackettSearchResult,
  preset: QualityPresetId
): number {
  const parsed = getParsedRelease(result);
  const seeders = Number(result.Seeders) || 0;
  const sizeGb = parseSizeBytes(result.Size) / BYTES_PER_GB;
  const baseRelevance = Math.max(0, result.Relevance ?? 0);
  const isFreeleech = result.DownloadVolumeFactor === 0;
  const isHalfLeech =
    result.DownloadVolumeFactor !== null &&
    result.DownloadVolumeFactor !== undefined &&
    result.DownloadVolumeFactor > 0 &&
    result.DownloadVolumeFactor < 1;

  // Base text relevance + seed health
  let score = baseRelevance * 18 + getSeederScore(seeders);

  // Penalize CAM/telesync across all presets
  if (parsed.source === "CAM") {
    score -= 45;
  }

  switch (preset) {
    case "balanced_1080p": {
      if (parsed.resolution === "1080p") score += 36;
      else if (parsed.resolution === "2160p") score += 18;
      else if (parsed.resolution === "720p") score += 12;
      else if (parsed.resolution === "480p") score -= 8;

      if (parsed.source === "WEB-DL" || parsed.source === "BluRay") score += 16;
      else if (parsed.source === "WEBRip") score += 10;
      else if (parsed.source === "REMUX") score += 8;

      if (parsed.videoCodec === "x264" || parsed.videoCodec === "HEVC") {
        score += 8;
      }

      // Ideal size band: 1.5 GB - 15 GB
      if (sizeGb >= 1.5 && sizeGb <= 15) score += 10;
      else if (sizeGb > 35) score -= 12;

      if (isFreeleech) score += 6;
      break;
    }

    case "4k_hdr": {
      if (parsed.resolution === "2160p") score += 50;
      else if (parsed.resolution === "1080p") score += 14;
      else if (parsed.resolution === "720p") score -= 10;
      else if (parsed.resolution === "480p") score -= 25;

      if (parsed.hdr.includes("DV")) score += 22;
      else if (parsed.hdr.includes("HDR10+")) score += 18;
      else if (parsed.hdr.includes("HDR")) score += 14;

      if (parsed.source === "REMUX") score += 22;
      else if (parsed.source === "BluRay") score += 16;
      else if (parsed.source === "WEB-DL") score += 12;

      if (parsed.audio === "Atmos" || parsed.audio === "TrueHD") score += 10;
      else if (parsed.audio === "DTS-HD MA" || parsed.audio === "DTS-HD") {
        score += 8;
      }

      if (parsed.videoCodec === "HEVC") score += 8;
      if (isFreeleech) score += 5;
      break;
    }

    case "small_hevc": {
      if (parsed.videoCodec === "HEVC" || parsed.videoCodec === "AV1") {
        score += 36;
      } else if (parsed.videoCodec === "x264") {
        score += 6;
      }

      if (parsed.resolution === "1080p") score += 22;
      else if (parsed.resolution === "720p") score += 16;
      else if (parsed.resolution === "2160p") score += 10;

      if (sizeGb > 0 && sizeGb <= 2.5) score += 26;
      else if (sizeGb > 2.5 && sizeGb <= 5) score += 16;
      else if (sizeGb > 5 && sizeGb <= 10) score += 4;
      else if (sizeGb > 15) score -= 22;

      if (parsed.source === "REMUX") score -= 18;
      if (isFreeleech) score += 5;
      break;
    }

    case "freeleech_first": {
      if (isFreeleech) score += 75;
      else if (isHalfLeech) score += 35;

      if (result.UploadVolumeFactor && result.UploadVolumeFactor > 1) {
        score += Math.min(15, result.UploadVolumeFactor * 5);
      }

      if (parsed.resolution === "1080p" || parsed.resolution === "2160p") {
        score += 14;
      }
      if (parsed.source === "WEB-DL" || parsed.source === "BluRay") {
        score += 8;
      }
      break;
    }
  }

  return score;
}
