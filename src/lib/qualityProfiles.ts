import {
  DEFAULT_QUALITY_PRESET,
  VALID_QUALITY_PRESETS,
  isValidQualityPreset,
} from "@/lib/qualityPresets";
import type { JackettSearchResult, QualityPresetId } from "@/types/search";

import {
  BUILT_IN_QUALITY_PROFILES,
  MAX_CUSTOM_QUALITY_PROFILES,
  QUALITY_PRESETS,
  type QualityPresetOption,
  type QualityProfile,
  type QualityProfileWeights,
  type QualitySizeBandRule,
} from "./qualityProfilePresets";
import { getParsedRelease } from "./releaseParser";
import { getNormalizedFields } from "./searchScoring";
import { BYTES_PER_GB, parseSizeBytes } from "./sizeUtils";

export {
  BUILT_IN_QUALITY_PROFILES,
  DEFAULT_QUALITY_PRESET,
  MAX_CUSTOM_QUALITY_PROFILES,
  QUALITY_PRESETS,
  VALID_QUALITY_PRESETS,
  isValidQualityPreset,
  type QualityPresetOption,
  type QualityProfile,
  type QualityProfileWeights,
  type QualitySizeBandRule,
};
export {
  explainQualityProfileScore,
  formatScoreDelta,
  formatSizeBandLabel,
  type QualityScoreExplanation,
  type QualityScoreFactor,
  type QualityScoreFactorCategory,
} from "./qualityScoreExplain";

const BUILT_IN_PROFILE_MAP = new Map<string, QualityProfile>(
  BUILT_IN_QUALITY_PROFILES.map((p) => [p.id, p])
);

export function cloneQualityProfileWeights(
  weights: QualityProfileWeights
): QualityProfileWeights {
  return {
    resolution: { ...weights.resolution },
    source: { ...weights.source },
    videoCodec: { ...weights.videoCodec },
    hdr: { ...weights.hdr },
    audio: { ...weights.audio },
    editions: { ...weights.editions },
    audioFlags: { ...weights.audioFlags },
    preferredLanguages: [...weights.preferredLanguages],
    preferredLanguageBonus: weights.preferredLanguageBonus,
    sizeBands: weights.sizeBands.map((b) => ({ ...b })),
    freeleech: weights.freeleech,
    halfLeech: weights.halfLeech,
    uploadMultiplierCap: weights.uploadMultiplierCap,
    preferredGroups: [...weights.preferredGroups],
    preferredGroupBonus: weights.preferredGroupBonus,
    penalizedKeywords: [...weights.penalizedKeywords],
    penalizedKeywordPenalty: weights.penalizedKeywordPenalty,
  };
}

export function resolveQualityProfile(
  presetOrProfile: QualityPresetId | QualityProfile,
  customProfiles?: readonly QualityProfile[]
): QualityProfile {
  if (typeof presetOrProfile !== "string") {
    return presetOrProfile;
  }
  const builtIn = BUILT_IN_PROFILE_MAP.get(presetOrProfile);
  if (builtIn) return builtIn;
  if (customProfiles) {
    const custom = customProfiles.find((p) => p.id === presetOrProfile);
    if (custom) return custom;
  }
  return BUILT_IN_QUALITY_PROFILES[0]!;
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

export interface PreparedQualityProfileTerms {
  preferredGroupsLower: ReadonlySet<string>;
  penalizedKeywordsLower: readonly string[];
}

export function prepareQualityProfileTerms(
  profile: QualityProfile
): PreparedQualityProfileTerms {
  const preferredGroupsLower = new Set<string>();
  for (const g of profile.weights.preferredGroups) {
    preferredGroupsLower.add(g.toLowerCase());
  }
  const penalizedKeywordsLower: string[] = [];
  for (const kw of profile.weights.penalizedKeywords) {
    if (kw) {
      penalizedKeywordsLower.push(kw.toLowerCase());
    }
  }
  return { preferredGroupsLower, penalizedKeywordsLower };
}

export function scoreResultForQualityProfile(
  result: JackettSearchResult,
  profile: QualityProfile,
  prepared?: PreparedQualityProfileTerms
): number {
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

  let score = baseRelevance * 18 + getSeederScore(seeders);

  if (parsed.resolution) {
    const resKey =
      parsed.resolution as keyof QualityProfileWeights["resolution"];
    if (resKey in w.resolution) {
      score += w.resolution[resKey];
    }
  }

  if (parsed.source) {
    const srcKey = parsed.source as keyof QualityProfileWeights["source"];
    if (srcKey in w.source) {
      score += w.source[srcKey];
    }
  }

  if (parsed.videoCodec) {
    const codecKey =
      parsed.videoCodec as keyof QualityProfileWeights["videoCodec"];
    if (codecKey in w.videoCodec) {
      score += w.videoCodec[codecKey];
    }
  }

  if (parsed.hdr.includes("DV")) score += w.hdr.DV;
  else if (parsed.hdr.includes("HDR10+")) score += w.hdr["HDR10+"];
  else if (parsed.hdr.includes("HDR")) score += w.hdr.HDR;

  if (parsed.audio) {
    const audioKey = parsed.audio as keyof QualityProfileWeights["audio"];
    if (audioKey in w.audio) {
      score += w.audio[audioKey];
    }
  }

  for (const edition of parsed.editions) {
    const edKey = edition as keyof QualityProfileWeights["editions"];
    if (edKey in w.editions) score += w.editions[edKey];
  }
  for (const flag of parsed.audioFlags) {
    const flagKey = flag as keyof QualityProfileWeights["audioFlags"];
    if (flagKey in w.audioFlags) score += w.audioFlags[flagKey];
  }
  if (
    w.preferredLanguages.length > 0 &&
    w.preferredLanguageBonus !== 0 &&
    parsed.languages.some((lang) => w.preferredLanguages.includes(lang))
  ) {
    score += w.preferredLanguageBonus;
  }

  for (const band of w.sizeBands) {
    if (matchesSizeBand(sizeGb, band)) {
      score += band.weight;
      break;
    }
  }

  if (isFreeleech) score += w.freeleech;
  else if (isHalfLeech) score += w.halfLeech;

  if (
    w.uploadMultiplierCap > 0 &&
    result.UploadVolumeFactor &&
    result.UploadVolumeFactor > 1
  ) {
    score += Math.min(w.uploadMultiplierCap, result.UploadVolumeFactor * 5);
  }

  if (prepared) {
    if (parsed.releaseGroup && prepared.preferredGroupsLower.size > 0) {
      if (
        prepared.preferredGroupsLower.has(parsed.releaseGroup.toLowerCase())
      ) {
        score += w.preferredGroupBonus;
      }
    }

    if (prepared.penalizedKeywordsLower.length > 0) {
      const { titleLower } = getNormalizedFields(result);
      for (const kwLower of prepared.penalizedKeywordsLower) {
        if (titleLower.includes(kwLower)) {
          score += w.penalizedKeywordPenalty;
        }
      }
    }
  } else {
    if (parsed.releaseGroup && w.preferredGroups.length > 0) {
      const groupLower = parsed.releaseGroup.toLowerCase();
      if (w.preferredGroups.some((g) => g.toLowerCase() === groupLower)) {
        score += w.preferredGroupBonus;
      }
    }

    if (w.penalizedKeywords.length > 0) {
      const { titleLower } = getNormalizedFields(result);
      for (const kw of w.penalizedKeywords) {
        if (kw && titleLower.includes(kw.toLowerCase())) {
          score += w.penalizedKeywordPenalty;
        }
      }
    }
  }

  return score;
}

export function scoreResultForQualityPreset(
  result: JackettSearchResult,
  preset: QualityPresetId | QualityProfile,
  customProfiles?: readonly QualityProfile[]
): number {
  const profile = resolveQualityProfile(preset, customProfiles);
  return scoreResultForQualityProfile(result, profile);
}

export function compareByQualityPreset(
  a: JackettSearchResult,
  b: JackettSearchResult,
  preset: QualityPresetId | QualityProfile,
  direction: "asc" | "desc" = "desc",
  customProfiles?: readonly QualityProfile[]
): number {
  const profile = resolveQualityProfile(preset, customProfiles);
  const diff =
    scoreResultForQualityProfile(b, profile) -
    scoreResultForQualityProfile(a, profile);
  if (diff !== 0) return direction === "asc" ? -diff : diff;
  const seedDiff = (Number(b.Seeders) || 0) - (Number(a.Seeders) || 0);
  return direction === "asc" ? -seedDiff : seedDiff;
}

/**
 * Sorts search results by quality preset/profile in O(N) score evaluations by precomputing
 * each item's score once before running Array.prototype.sort.
 */
export function sortByQualityPreset(
  results: JackettSearchResult[],
  preset: QualityPresetId | QualityProfile,
  direction: "asc" | "desc" = "desc",
  customProfiles?: readonly QualityProfile[]
): JackettSearchResult[] {
  if (results.length < 2) {
    return [...results];
  }

  const profile = resolveQualityProfile(preset, customProfiles);
  const preparedTerms = prepareQualityProfileTerms(profile);
  const decorated = results.map((item) => ({
    item,
    score: scoreResultForQualityProfile(item, profile, preparedTerms),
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

function clampWeight(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(-100, Math.min(100, Math.round(value)));
}

function sanitizeTermList(raw: unknown, maxItems = 30): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(
    new Set(
      raw
        .filter((v): v is string => typeof v === "string")
        .map((v) => v.trim().slice(0, 40))
        .filter(Boolean)
    )
  ).slice(0, maxItems);
}

export function normalizeCustomQualityProfile(
  raw: unknown
): QualityProfile | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  const id = typeof record.id === "string" ? record.id.trim() : "";
  const label =
    typeof record.label === "string" ? record.label.trim().slice(0, 40) : "";
  if (!id || !label || VALID_QUALITY_PRESETS.has(id)) return null;

  const base = cloneQualityProfileWeights(
    BUILT_IN_QUALITY_PROFILES[0]!.weights
  );
  const rw =
    record.weights && typeof record.weights === "object"
      ? (record.weights as Record<string, unknown>)
      : {};
  const res =
    rw.resolution && typeof rw.resolution === "object"
      ? (rw.resolution as Record<string, unknown>)
      : {};
  const src =
    rw.source && typeof rw.source === "object"
      ? (rw.source as Record<string, unknown>)
      : {};
  const codec =
    rw.videoCodec && typeof rw.videoCodec === "object"
      ? (rw.videoCodec as Record<string, unknown>)
      : {};
  const hdr =
    rw.hdr && typeof rw.hdr === "object"
      ? (rw.hdr as Record<string, unknown>)
      : {};
  const audio =
    rw.audio && typeof rw.audio === "object"
      ? (rw.audio as Record<string, unknown>)
      : {};
  const editions =
    rw.editions && typeof rw.editions === "object"
      ? (rw.editions as Record<string, unknown>)
      : {};
  const audioFlags =
    rw.audioFlags && typeof rw.audioFlags === "object"
      ? (rw.audioFlags as Record<string, unknown>)
      : {};

  const sizeBands: QualitySizeBandRule[] = Array.isArray(rw.sizeBands)
    ? rw.sizeBands
        .filter((b): b is Record<string, unknown> =>
          Boolean(b && typeof b === "object")
        )
        .slice(0, 6)
        .map((b) => ({
          ...(typeof b.minGb === "number" &&
          Number.isFinite(b.minGb) &&
          b.minGb >= 0
            ? { minGb: b.minGb }
            : {}),
          ...(b.minExclusive === true ? { minExclusive: true } : {}),
          ...(typeof b.maxGb === "number" &&
          Number.isFinite(b.maxGb) &&
          b.maxGb >= 0
            ? { maxGb: b.maxGb }
            : {}),
          weight: clampWeight(b.weight, 0),
        }))
    : base.sizeBands;

  const shortLabel =
    typeof record.shortLabel === "string" && record.shortLabel.trim()
      ? record.shortLabel.trim().slice(0, 24)
      : label.slice(0, 24);
  const description =
    typeof record.description === "string"
      ? record.description.trim().slice(0, 140)
      : "";

  return {
    id,
    label,
    shortLabel,
    description,
    builtIn: false,
    weights: {
      resolution: {
        "2160p": clampWeight(res["2160p"], base.resolution["2160p"]),
        "1080p": clampWeight(res["1080p"], base.resolution["1080p"]),
        "720p": clampWeight(res["720p"], base.resolution["720p"]),
        "480p": clampWeight(res["480p"], base.resolution["480p"]),
      },
      source: {
        REMUX: clampWeight(src.REMUX, base.source.REMUX),
        BluRay: clampWeight(src.BluRay, base.source.BluRay),
        "WEB-DL": clampWeight(src["WEB-DL"], base.source["WEB-DL"]),
        WEBRip: clampWeight(src.WEBRip, base.source.WEBRip),
        HDTV: clampWeight(src.HDTV, base.source.HDTV),
        DVDRip: clampWeight(src.DVDRip, base.source.DVDRip),
        CAM: clampWeight(src.CAM, base.source.CAM),
      },
      videoCodec: {
        HEVC: clampWeight(codec.HEVC, base.videoCodec.HEVC),
        AV1: clampWeight(codec.AV1, base.videoCodec.AV1),
        x264: clampWeight(codec.x264, base.videoCodec.x264),
      },
      hdr: {
        DV: clampWeight(hdr.DV, base.hdr.DV),
        "HDR10+": clampWeight(hdr["HDR10+"], base.hdr["HDR10+"]),
        HDR: clampWeight(hdr.HDR, base.hdr.HDR),
      },
      audio: {
        Atmos: clampWeight(audio.Atmos, base.audio.Atmos),
        TrueHD: clampWeight(audio.TrueHD, base.audio.TrueHD),
        "DTS-HD MA": clampWeight(audio["DTS-HD MA"], base.audio["DTS-HD MA"]),
        "DTS-HD": clampWeight(audio["DTS-HD"], base.audio["DTS-HD"]),
      },
      editions: {
        PROPER: clampWeight(editions.PROPER, base.editions.PROPER),
        REPACK: clampWeight(editions.REPACK, base.editions.REPACK),
        Extended: clampWeight(editions.Extended, base.editions.Extended),
        Remastered: clampWeight(editions.Remastered, base.editions.Remastered),
        IMAX: clampWeight(editions.IMAX, base.editions.IMAX),
        Internal: clampWeight(editions.Internal, base.editions.Internal),
      },
      audioFlags: {
        DUAL: clampWeight(audioFlags.DUAL, base.audioFlags.DUAL),
        MULTI: clampWeight(audioFlags.MULTI, base.audioFlags.MULTI),
      },
      preferredLanguages: sanitizeTermList(rw.preferredLanguages, 10),
      preferredLanguageBonus: clampWeight(
        rw.preferredLanguageBonus,
        base.preferredLanguageBonus
      ),
      sizeBands,
      freeleech: clampWeight(rw.freeleech, base.freeleech),
      halfLeech: clampWeight(rw.halfLeech, base.halfLeech),
      uploadMultiplierCap: Math.max(
        0,
        clampWeight(rw.uploadMultiplierCap, base.uploadMultiplierCap)
      ),
      preferredGroups: sanitizeTermList(rw.preferredGroups),
      preferredGroupBonus: clampWeight(
        rw.preferredGroupBonus,
        base.preferredGroupBonus
      ),
      penalizedKeywords: sanitizeTermList(rw.penalizedKeywords),
      penalizedKeywordPenalty: clampWeight(
        rw.penalizedKeywordPenalty,
        base.penalizedKeywordPenalty
      ),
    },
  };
}
