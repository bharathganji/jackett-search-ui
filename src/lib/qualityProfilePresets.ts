import type { BuiltInQualityPresetId, QualityPresetId } from "@/types/search";

export const MAX_CUSTOM_QUALITY_PROFILES = 20;

export interface QualitySizeBandRule {
  minGb?: number | undefined;
  minExclusive?: boolean | undefined;
  maxGb?: number | undefined;
  weight: number;
}

export interface QualityProfileWeights {
  resolution: {
    "2160p": number;
    "1080p": number;
    "720p": number;
    "480p": number;
  };
  source: {
    REMUX: number;
    BluRay: number;
    "WEB-DL": number;
    WEBRip: number;
    HDTV: number;
    DVDRip: number;
    CAM: number;
  };
  videoCodec: {
    HEVC: number;
    AV1: number;
    x264: number;
  };
  hdr: {
    DV: number;
    "HDR10+": number;
    HDR: number;
  };
  audio: {
    Atmos: number;
    TrueHD: number;
    "DTS-HD MA": number;
    "DTS-HD": number;
  };
  editions: {
    PROPER: number;
    REPACK: number;
    Extended: number;
    Remastered: number;
    IMAX: number;
    Internal: number;
  };
  audioFlags: {
    DUAL: number;
    MULTI: number;
  };
  preferredLanguages: string[];
  preferredLanguageBonus: number;
  sizeBands: QualitySizeBandRule[];
  freeleech: number;
  halfLeech: number;
  uploadMultiplierCap: number;
  preferredGroups: string[];
  preferredGroupBonus: number;
  penalizedKeywords: string[];
  penalizedKeywordPenalty: number;
}

export interface QualityProfile {
  id: QualityPresetId;
  label: string;
  shortLabel: string;
  description: string;
  builtIn: boolean;
  weights: QualityProfileWeights;
}

export interface QualityPresetOption {
  id: BuiltInQualityPresetId;
  label: string;
  shortLabel: string;
  description: string;
}

export const BUILT_IN_QUALITY_PROFILES: readonly QualityProfile[] = [
  {
    id: "balanced_1080p",
    label: "Balanced 1080p",
    shortLabel: "Balanced 1080p",
    description:
      "Prefers well-seeded 1080p BluRay/WEB-DL releases of moderate size",
    builtIn: true,
    weights: {
      resolution: { "2160p": 18, "1080p": 36, "720p": 12, "480p": -8 },
      source: {
        REMUX: 8,
        BluRay: 16,
        "WEB-DL": 16,
        WEBRip: 10,
        HDTV: 0,
        DVDRip: 0,
        CAM: -45,
      },
      videoCodec: { HEVC: 8, AV1: 0, x264: 8 },
      hdr: { DV: 0, "HDR10+": 0, HDR: 0 },
      audio: { Atmos: 0, TrueHD: 0, "DTS-HD MA": 0, "DTS-HD": 0 },
      editions: {
        PROPER: 4,
        REPACK: 4,
        Extended: 0,
        Remastered: 0,
        IMAX: 0,
        Internal: 0,
      },
      audioFlags: { DUAL: 0, MULTI: 0 },
      preferredLanguages: [],
      preferredLanguageBonus: 12,
      sizeBands: [
        { minGb: 1.5, maxGb: 15, weight: 10 },
        { minGb: 35, minExclusive: true, weight: -12 },
      ],
      freeleech: 6,
      halfLeech: 0,
      uploadMultiplierCap: 0,
      preferredGroups: [],
      preferredGroupBonus: 18,
      penalizedKeywords: [],
      penalizedKeywordPenalty: -30,
    },
  },
  {
    id: "4k_hdr",
    label: "4K HDR",
    shortLabel: "4K HDR",
    description:
      "Prioritizes 2160p, DV/HDR10+/HDR, REMUX/BluRay, and Atmos/TrueHD",
    builtIn: true,
    weights: {
      resolution: { "2160p": 50, "1080p": 14, "720p": -10, "480p": -25 },
      source: {
        REMUX: 22,
        BluRay: 16,
        "WEB-DL": 12,
        WEBRip: 0,
        HDTV: 0,
        DVDRip: 0,
        CAM: -45,
      },
      videoCodec: { HEVC: 8, AV1: 0, x264: 0 },
      hdr: { DV: 22, "HDR10+": 18, HDR: 14 },
      audio: { Atmos: 10, TrueHD: 10, "DTS-HD MA": 8, "DTS-HD": 8 },
      editions: {
        PROPER: 4,
        REPACK: 4,
        Extended: 0,
        Remastered: 4,
        IMAX: 4,
        Internal: 0,
      },
      audioFlags: { DUAL: 0, MULTI: 0 },
      preferredLanguages: [],
      preferredLanguageBonus: 12,
      sizeBands: [],
      freeleech: 5,
      halfLeech: 0,
      uploadMultiplierCap: 0,
      preferredGroups: [],
      preferredGroupBonus: 18,
      penalizedKeywords: [],
      penalizedKeywordPenalty: -30,
    },
  },
  {
    id: "small_hevc",
    label: "Small HEVC",
    shortLabel: "Small HEVC",
    description:
      "Favors compact HEVC/AV1 encodes under 4 GB with healthy seeds",
    builtIn: true,
    weights: {
      resolution: { "2160p": 10, "1080p": 22, "720p": 16, "480p": 0 },
      source: {
        REMUX: -18,
        BluRay: 0,
        "WEB-DL": 0,
        WEBRip: 0,
        HDTV: 0,
        DVDRip: 0,
        CAM: -45,
      },
      videoCodec: { HEVC: 36, AV1: 36, x264: 6 },
      hdr: { DV: 0, "HDR10+": 0, HDR: 0 },
      audio: { Atmos: 0, TrueHD: 0, "DTS-HD MA": 0, "DTS-HD": 0 },
      editions: {
        PROPER: 4,
        REPACK: 4,
        Extended: 0,
        Remastered: 0,
        IMAX: 0,
        Internal: 0,
      },
      audioFlags: { DUAL: 0, MULTI: 0 },
      preferredLanguages: [],
      preferredLanguageBonus: 12,
      sizeBands: [
        { minGb: 0, minExclusive: true, maxGb: 2.5, weight: 26 },
        { minGb: 2.5, minExclusive: true, maxGb: 5, weight: 16 },
        { minGb: 5, minExclusive: true, maxGb: 10, weight: 4 },
        { minGb: 15, minExclusive: true, weight: -22 },
      ],
      freeleech: 5,
      halfLeech: 0,
      uploadMultiplierCap: 0,
      preferredGroups: [],
      preferredGroupBonus: 18,
      penalizedKeywords: [],
      penalizedKeywordPenalty: -30,
    },
  },
  {
    id: "freeleech_first",
    label: "Freeleech First",
    shortLabel: "Freeleech",
    description:
      "Ranks Freeleech and half-leech releases ahead of standard ratio torrents",
    builtIn: true,
    weights: {
      resolution: { "2160p": 14, "1080p": 14, "720p": 0, "480p": 0 },
      source: {
        REMUX: 0,
        BluRay: 8,
        "WEB-DL": 8,
        WEBRip: 0,
        HDTV: 0,
        DVDRip: 0,
        CAM: -45,
      },
      videoCodec: { HEVC: 0, AV1: 0, x264: 0 },
      hdr: { DV: 0, "HDR10+": 0, HDR: 0 },
      audio: { Atmos: 0, TrueHD: 0, "DTS-HD MA": 0, "DTS-HD": 0 },
      editions: {
        PROPER: 4,
        REPACK: 4,
        Extended: 0,
        Remastered: 0,
        IMAX: 0,
        Internal: 0,
      },
      audioFlags: { DUAL: 0, MULTI: 0 },
      preferredLanguages: [],
      preferredLanguageBonus: 12,
      sizeBands: [],
      freeleech: 75,
      halfLeech: 35,
      uploadMultiplierCap: 15,
      preferredGroups: [],
      preferredGroupBonus: 18,
      penalizedKeywords: [],
      penalizedKeywordPenalty: -30,
    },
  },
] as const;

export const QUALITY_PRESETS: readonly QualityPresetOption[] =
  BUILT_IN_QUALITY_PROFILES.map((p) => ({
    id: p.id as BuiltInQualityPresetId,
    label: p.label,
    shortLabel: p.shortLabel,
    description: p.description,
  }));
