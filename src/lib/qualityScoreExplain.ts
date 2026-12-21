import type { JackettSearchResult } from "@/types/search";

import type {
  QualityProfile,
  QualityProfileWeights,
  QualitySizeBandRule,
} from "./qualityProfilePresets";
import type { PreparedQualityProfileTerms } from "./qualityProfiles";
import { getParsedRelease } from "./releaseParser";
import { getNormalizedFields } from "./searchScoring";
import { BYTES_PER_GB, parseSizeBytes } from "./sizeUtils";

export type QualityScoreFactorCategory =
  | "relevance"
  | "seeders"
  | "resolution"
  | "source"
  | "codec"
  | "hdr"
  | "audio"
  | "edition"
  | "language"
  | "size"
  | "tracker"
  | "group"
  | "keyword";

export interface QualityScoreFactor {
  key: string;
  label: string;
  category: QualityScoreFactorCategory;
  delta: number;
}

export interface QualityScoreExplanation {
  total: number;
  factors: QualityScoreFactor[];
}

function getSeederScore(seeders: number): number {
  if (seeders <= 0) return -40;
  return Math.min(28, Math.log10(seeders + 1) * 12);
}

function matchesSizeBand(sizeGb: number, band: QualitySizeBandRule): boolean {
  if (band.minGb !== undefined) {
    if (band.minExclusive ? sizeGb <= band.minGb : sizeGb < band.minGb) {
      return false;
    }
  }
  if (band.maxGb !== undefined && sizeGb > band.maxGb) {
    return false;
  }
  return true;
}

export function formatSizeBandLabel(band: QualitySizeBandRule): string {
  const hasMin = band.minGb !== undefined;
  const hasMax = band.maxGb !== undefined;
  if (hasMin && hasMax) {
    const op = band.minExclusive ? ">" : "≥";
    return `${op}${band.minGb}–${band.maxGb} GB`;
  }
  if (hasMin) {
    const op = band.minExclusive ? ">" : "≥";
    return `${op}${band.minGb} GB`;
  }
  if (hasMax) {
    return `≤${band.maxGb} GB`;
  }
  return "Any size";
}

export function formatScoreDelta(delta: number): string {
  const rounded = Math.round(delta * 10) / 10;
  const formatted = Number.isInteger(rounded)
    ? String(rounded)
    : rounded.toFixed(1);
  return rounded > 0 ? `+${formatted}` : formatted;
}

export function explainQualityProfileScore(
  result: JackettSearchResult,
  profile: QualityProfile,
  prepared?: PreparedQualityProfileTerms
): QualityScoreExplanation {
  const w = profile.weights;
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

  const factors: QualityScoreFactor[] = [];
  const push = (
    key: string,
    label: string,
    category: QualityScoreFactorCategory,
    delta: number
  ) => {
    if (delta !== 0) {
      factors.push({ key, label, category, delta });
    }
  };

  push("relevance", "Search relevance", "relevance", baseRelevance * 18);
  push(
    "seeders",
    seeders <= 0 ? "No seeders" : `${seeders} seeders`,
    "seeders",
    getSeederScore(seeders)
  );

  if (parsed.resolution) {
    const resKey =
      parsed.resolution as keyof QualityProfileWeights["resolution"];
    if (resKey in w.resolution) {
      push(`resolution:${resKey}`, resKey, "resolution", w.resolution[resKey]);
    }
  }

  if (parsed.source) {
    const srcKey = parsed.source as keyof QualityProfileWeights["source"];
    if (srcKey in w.source) {
      push(`source:${srcKey}`, srcKey, "source", w.source[srcKey]);
    }
  }

  if (parsed.videoCodec) {
    const codecKey =
      parsed.videoCodec as keyof QualityProfileWeights["videoCodec"];
    if (codecKey in w.videoCodec) {
      push(`codec:${codecKey}`, codecKey, "codec", w.videoCodec[codecKey]);
    }
  }

  if (parsed.hdr.includes("DV")) {
    push("hdr:DV", "Dolby Vision", "hdr", w.hdr.DV);
  } else if (parsed.hdr.includes("HDR10+")) {
    push("hdr:HDR10+", "HDR10+", "hdr", w.hdr["HDR10+"]);
  } else if (parsed.hdr.includes("HDR")) {
    push("hdr:HDR", "HDR", "hdr", w.hdr.HDR);
  }

  if (parsed.audio) {
    const audioKey = parsed.audio as keyof QualityProfileWeights["audio"];
    if (audioKey in w.audio) {
      push(`audio:${audioKey}`, audioKey, "audio", w.audio[audioKey]);
    }
  }

  for (const edition of parsed.editions) {
    const edKey = edition as keyof QualityProfileWeights["editions"];
    if (edKey in w.editions) {
      push(`edition:${edKey}`, edKey, "edition", w.editions[edKey]);
    }
  }

  for (const flag of parsed.audioFlags) {
    const flagKey = flag as keyof QualityProfileWeights["audioFlags"];
    if (flagKey in w.audioFlags) {
      push(`audioFlag:${flagKey}`, flagKey, "language", w.audioFlags[flagKey]);
    }
  }

  if (w.preferredLanguages.length > 0 && w.preferredLanguageBonus !== 0) {
    const matchedLang = parsed.languages.find((lang) =>
      w.preferredLanguages.includes(lang)
    );
    if (matchedLang) {
      push(
        `language:${matchedLang}`,
        `Language (${matchedLang})`,
        "language",
        w.preferredLanguageBonus
      );
    }
  }

  for (const band of w.sizeBands) {
    if (matchesSizeBand(sizeGb, band)) {
      push(
        "sizeBand",
        `Size (${formatSizeBandLabel(band)})`,
        "size",
        band.weight
      );
      break;
    }
  }

  if (isFreeleech) {
    push("freeleech", "Freeleech", "tracker", w.freeleech);
  } else if (isHalfLeech) {
    push("halfLeech", "Half-leech", "tracker", w.halfLeech);
  }

  if (
    w.uploadMultiplierCap > 0 &&
    result.UploadVolumeFactor &&
    result.UploadVolumeFactor > 1
  ) {
    push(
      "uploadMultiplier",
      `${result.UploadVolumeFactor}x Upload`,
      "tracker",
      Math.min(w.uploadMultiplierCap, result.UploadVolumeFactor * 5)
    );
  }

  if (prepared) {
    if (parsed.releaseGroup && prepared.preferredGroupsLower.size > 0) {
      if (
        prepared.preferredGroupsLower.has(parsed.releaseGroup.toLowerCase())
      ) {
        push(
          `group:${parsed.releaseGroup}`,
          `Group -${parsed.releaseGroup}`,
          "group",
          w.preferredGroupBonus
        );
      }
    }

    if (prepared.penalizedKeywordsLower.length > 0) {
      const { titleLower } = getNormalizedFields(result);
      for (const kwLower of prepared.penalizedKeywordsLower) {
        if (titleLower.includes(kwLower)) {
          push(
            `keyword:${kwLower}`,
            `Keyword "${kwLower}"`,
            "keyword",
            w.penalizedKeywordPenalty
          );
        }
      }
    }
  } else {
    if (parsed.releaseGroup && w.preferredGroups.length > 0) {
      const groupLower = parsed.releaseGroup.toLowerCase();
      if (w.preferredGroups.some((g) => g.toLowerCase() === groupLower)) {
        push(
          `group:${parsed.releaseGroup}`,
          `Group -${parsed.releaseGroup}`,
          "group",
          w.preferredGroupBonus
        );
      }
    }

    if (w.penalizedKeywords.length > 0) {
      const { titleLower } = getNormalizedFields(result);
      for (const kw of w.penalizedKeywords) {
        if (kw && titleLower.includes(kw.toLowerCase())) {
          push(
            `keyword:${kw.toLowerCase()}`,
            `Keyword "${kw}"`,
            "keyword",
            w.penalizedKeywordPenalty
          );
        }
      }
    }
  }

  const total = factors.reduce((sum, factor) => sum + factor.delta, 0);
  return { total, factors };
}
