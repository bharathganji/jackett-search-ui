import type { JackettSearchResult } from "@/types/search";

import {
  RELEASE_BOOK_FORMAT_OPTIONS,
  RELEASE_MUSIC_FORMAT_OPTIONS,
  RELEASE_MUSIC_MEDIA_OPTIONS,
  extractAudioBookMetadata,
  isAudioResult,
  isBookResult,
} from "./audioBookParser";
import {
  RELEASE_AUDIO_FLAG_OPTIONS,
  RELEASE_EDITION_OPTIONS,
  RELEASE_LANGUAGE_OPTIONS,
  extractEpisodeInfo,
  extractLanguagesAndEditions,
} from "./releaseMetadataParser";
import { resolveCanonicalResult } from "./resultAliasRegistry";

export {
  RELEASE_AUDIO_FLAG_OPTIONS,
  RELEASE_BOOK_FORMAT_OPTIONS,
  RELEASE_EDITION_OPTIONS,
  RELEASE_LANGUAGE_OPTIONS,
  RELEASE_MUSIC_FORMAT_OPTIONS,
  RELEASE_MUSIC_MEDIA_OPTIONS,
  isAudioResult,
  isBookResult,
};

export interface ParsedReleaseInfo {
  resolution: string | null;
  source: string | null;
  videoCodec: string | null;
  hdr: string[];
  audio: string | null;
  seasonEpisode: string | null;
  seasonNumber: number | null;
  episodeNumbers: number[];
  episodeStart: number | null;
  episodeEnd: number | null;
  isEpisode: boolean;
  isSeasonPack: boolean;
  releaseGroup: string | null;
  languages: string[];
  audioFlags: string[];
  editions: string[];
  musicFormat: string | null;
  musicMedia: string | null;
  bookFormat: string | null;
  badges: string[];
}

export const RELEASE_QUALITY_OPTIONS = [
  "2160p",
  "1080p",
  "720p",
  "480p",
] as const;

export const RELEASE_CODEC_OPTIONS = ["HEVC", "x264", "AV1", "REMUX"] as const;

export const RELEASE_SOURCE_OPTIONS = [
  "BluRay",
  "WEB-DL",
  "WEBRip",
  "HDTV",
  "DVDRip",
  "CAM",
] as const;

export const RELEASE_HDR_OPTIONS = ["DV", "HDR10+", "HDR"] as const;

export const RELEASE_AUDIO_OPTIONS = [
  "Atmos",
  "TrueHD",
  "DTS-HD MA",
  "DTS-HD",
  "DTS",
  "DDP",
  "AC3",
  "FLAC",
  "AAC",
  "MP3",
] as const;

const SEP_START = "(?:^|[\\s._\\-([/])";
const SEP_END = "(?:$|[\\s._\\-)\\]/])";

const RESOLUTION_RULES: Array<{ label: string; regex: RegExp }> = [
  {
    label: "2160p",
    regex: new RegExp(`${SEP_START}(?:2160p|4k|uhd)${SEP_END}`, "i"),
  },
  { label: "1080p", regex: new RegExp(`${SEP_START}1080p${SEP_END}`, "i") },
  { label: "720p", regex: new RegExp(`${SEP_START}720p${SEP_END}`, "i") },
  {
    label: "480p",
    regex: new RegExp(`${SEP_START}(?:480p|576p)${SEP_END}`, "i"),
  },
];

const SOURCE_RULES: Array<{ label: string; regex: RegExp }> = [
  {
    label: "REMUX",
    regex: new RegExp(`${SEP_START}(?:bd)?remux${SEP_END}`, "i"),
  },
  {
    label: "BluRay",
    regex: new RegExp(
      `${SEP_START}(?:blu-?ray|bdrip|brrip|uhd\\.?blu-?ray)${SEP_END}`,
      "i"
    ),
  },
  {
    label: "WEB-DL",
    regex: new RegExp(`${SEP_START}(?:web-?dl|webdl)${SEP_END}`, "i"),
  },
  {
    label: "WEBRip",
    regex: new RegExp(`${SEP_START}web-?rip${SEP_END}`, "i"),
  },
  {
    label: "HDTV",
    regex: new RegExp(`${SEP_START}(?:hd|pd)tv${SEP_END}`, "i"),
  },
  { label: "DVDRip", regex: new RegExp(`${SEP_START}dvd-?rip${SEP_END}`, "i") },
  {
    label: "CAM",
    regex: new RegExp(
      `${SEP_START}(?:hd)?(?:cam|ts|telesync|tc|telecine|hdts)${SEP_END}`,
      "i"
    ),
  },
];

const VIDEO_CODEC_RULES: Array<{ label: string; regex: RegExp }> = [
  {
    label: "HEVC",
    regex: new RegExp(`${SEP_START}(?:hevc|x265|h\\.?265)${SEP_END}`, "i"),
  },
  {
    label: "x264",
    regex: new RegExp(`${SEP_START}(?:x264|h\\.?264|avc)${SEP_END}`, "i"),
  },
  { label: "AV1", regex: new RegExp(`${SEP_START}av1${SEP_END}`, "i") },
  { label: "VP9", regex: new RegExp(`${SEP_START}vp9${SEP_END}`, "i") },
  {
    label: "XviD",
    regex: new RegExp(`${SEP_START}(?:xvid|divx)${SEP_END}`, "i"),
  },
];

const HDR_RULES: Array<{ label: string; regex: RegExp }> = [
  {
    label: "DV",
    regex: new RegExp(
      `${SEP_START}(?:dv|dovi|dolby[.\\s_-]?vision)${SEP_END}`,
      "i"
    ),
  },
  {
    label: "HDR10+",
    regex: new RegExp(`${SEP_START}hdr10\\+${SEP_END}`, "i"),
  },
  {
    label: "HDR",
    regex: new RegExp(`${SEP_START}hdr(?:10)?${SEP_END}`, "i"),
  },
  { label: "HLG", regex: new RegExp(`${SEP_START}hlg${SEP_END}`, "i") },
];

const AUDIO_RULES: Array<{ label: string; regex: RegExp }> = [
  { label: "Atmos", regex: new RegExp(`${SEP_START}atmos${SEP_END}`, "i") },
  { label: "TrueHD", regex: new RegExp(`${SEP_START}truehd${SEP_END}`, "i") },
  {
    label: "DTS-HD MA",
    regex: new RegExp(`${SEP_START}dts[.\\s_-]?hd[.\\s_-]?ma${SEP_END}`, "i"),
  },
  {
    label: "DTS-HD",
    regex: new RegExp(`${SEP_START}dts[.\\s_-]?hd${SEP_END}`, "i"),
  },
  { label: "DTS", regex: new RegExp(`${SEP_START}dts${SEP_END}`, "i") },
  {
    label: "DDP",
    regex: new RegExp(
      `${SEP_START}(?:ddp|dd\\+|e-?ac-?3)(?:\\d\\.\\d)?${SEP_END}`,
      "i"
    ),
  },
  {
    label: "AC3",
    regex: new RegExp(`${SEP_START}(?:ac-?3|dd5\\.1)${SEP_END}`, "i"),
  },
  { label: "FLAC", regex: new RegExp(`${SEP_START}flac${SEP_END}`, "i") },
  {
    label: "AAC",
    regex: new RegExp(`${SEP_START}aac(?:\\d\\.\\d)?${SEP_END}`, "i"),
  },
  { label: "MP3", regex: new RegExp(`${SEP_START}mp3${SEP_END}`, "i") },
];

const SEASON_EPISODE_REGEX =
  /(?:^|[\s._\-([/])(S(\d{1,2})E\d{1,3}(?:-?E?\d{1,3})?|S(\d{1,2}))(?:$|[\s._\-)\]/])/i;
const SEASON_WORD_REGEX =
  /(?:^|[\s._\-([/])season[\s._-]*(\d{1,2})(?:$|[\s._\-)\]/])/i;
const EPISODE_TOKEN_REGEX =
  /(?:^|[\s._\-([/])(?:S\d{1,2}E\d{1,3}|\d{1,2}x\d{1,3}|E(?:p(?:isode)?)?[\s._-]?\d{1,3})(?:$|[\s._\-)\]/])/i;
const COMPLETE_PACK_REGEX =
  /(?:^|[\s._\-([/])(?:complete|full[\s._-]*season|season[\s._-]*pack|S\d{1,2}-S\d{1,2})(?:$|[\s._\-)\]/])/i;

const TV_CATEGORY_DESC_PATTERN =
  /\b(tv|television|series|episode|season|anime)\b/i;

const NON_GROUP_SUFFIXES = new Set([
  "dl",
  "rip",
  "hd",
  "ma",
  "ray",
  "ac3",
  "avc",
  "hevc",
  "x264",
  "x265",
  "h264",
  "h265",
  "264",
  "265",
  "10bit",
  "8bit",
  "hdr",
  "hdr10",
  "dv",
  "atmos",
  "truehd",
  "dts",
  "aac",
  "flac",
  "mp3",
  "remux",
  "web",
  "bluray",
  "hdtv",
  "dvdrip",
  "repack",
  "proper",
  "internal",
  "extended",
  "unrated",
  "multi",
  "dual",
  "remastered",
  "imax",
  "sub",
  "subbed",
  "dub",
  "dubbed",
]);

function extractReleaseGroup(title: string): string | null {
  const cleaned = title
    .trim()
    .replace(/\.(mkv|mp4|avi|mov|m4v|flac|mp3|zip|rar|iso|epub|pdf)$/i, "")
    .replace(/\[[^\]]+\]\s*$/, "")
    .trim();

  const match = cleaned.match(/-([A-Za-z0-9]{2,20})$/);
  if (!match?.[1]) return null;

  const candidate = match[1];
  if (NON_GROUP_SUFFIXES.has(candidate.toLowerCase())) {
    return null;
  }
  if (/^\d+$/.test(candidate)) {
    return null;
  }
  return candidate;
}

export function parseReleaseTitle(title: string): ParsedReleaseInfo {
  if (!title) {
    return {
      resolution: null,
      source: null,
      videoCodec: null,
      hdr: [],
      audio: null,
      seasonEpisode: null,
      seasonNumber: null,
      episodeNumbers: [],
      episodeStart: null,
      episodeEnd: null,
      isEpisode: false,
      isSeasonPack: false,
      releaseGroup: null,
      languages: [],
      audioFlags: [],
      editions: [],
      musicFormat: null,
      musicMedia: null,
      bookFormat: null,
      badges: [],
    };
  }

  let resolution: string | null = null;
  for (const rule of RESOLUTION_RULES) {
    if (rule.regex.test(title)) {
      resolution = rule.label;
      break;
    }
  }

  let source: string | null = null;
  for (const rule of SOURCE_RULES) {
    if (rule.regex.test(title)) {
      source = rule.label;
      break;
    }
  }

  let videoCodec: string | null = null;
  for (const rule of VIDEO_CODEC_RULES) {
    if (rule.regex.test(title)) {
      videoCodec = rule.label;
      break;
    }
  }

  const hdr: string[] = [];
  for (const rule of HDR_RULES) {
    if (rule.regex.test(title)) {
      // Avoid duplicating HDR when HDR10+ already matched
      if (rule.label === "HDR" && hdr.includes("HDR10+")) {
        continue;
      }
      hdr.push(rule.label);
    }
  }

  let audio: string | null = null;
  for (const rule of AUDIO_RULES) {
    if (rule.regex.test(title)) {
      audio = rule.label;
      break;
    }
  }

  const seMatch = title.match(SEASON_EPISODE_REGEX);
  const seasonWordMatch = title.match(SEASON_WORD_REGEX);
  let seasonEpisode: string | null = seMatch?.[1]
    ? seMatch[1].toUpperCase()
    : null;
  let seasonNumber: number | null = null;

  if (seMatch?.[2]) {
    seasonNumber = Number(seMatch[2]);
  } else if (seMatch?.[3]) {
    seasonNumber = Number(seMatch[3]);
  } else if (seasonWordMatch?.[1]) {
    seasonNumber = Number(seasonWordMatch[1]);
    if (!seasonEpisode) {
      seasonEpisode = `S${String(seasonNumber).padStart(2, "0")}`;
    }
  }

  const epInfo = extractEpisodeInfo(title);
  if (seasonNumber === null && epInfo.seasonFromEpisode !== null) {
    seasonNumber = epInfo.seasonFromEpisode;
  }

  const isEpisode =
    EPISODE_TOKEN_REGEX.test(title) || epInfo.episodeNumbers.length > 0;
  const hasCompletePackToken = COMPLETE_PACK_REGEX.test(title);
  const isSeasonPack =
    !isEpisode && (hasCompletePackToken || seasonNumber !== null);

  const releaseGroup = extractReleaseGroup(title);
  const { languages, audioFlags, editions } =
    extractLanguagesAndEditions(title);
  const { musicFormat, musicMedia, bookFormat } =
    extractAudioBookMetadata(title);

  // Build compact high-signal badges capped at 5 tokens
  const badges: string[] = [];
  if (seasonEpisode) badges.push(seasonEpisode);
  if (resolution) badges.push(resolution);
  if (source) badges.push(source);
  if (hdr.length > 0 && hdr[0]) badges.push(hdr[0]);
  if (videoCodec) badges.push(videoCodec);
  if (audio && badges.length < 5) badges.push(audio);
  if (!resolution && !videoCodec && !source) {
    if (bookFormat && badges.length < 5) badges.push(bookFormat);
    if (
      musicFormat &&
      !badges.includes(musicFormat) &&
      !(musicFormat === "24-bit FLAC" && badges.includes("FLAC")) &&
      badges.length < 5
    ) {
      badges.push(musicFormat);
    }
    if (musicMedia && badges.length < 5) badges.push(musicMedia);
  }

  return {
    resolution,
    source,
    videoCodec,
    hdr,
    audio,
    seasonEpisode,
    seasonNumber,
    episodeNumbers: epInfo.episodeNumbers,
    episodeStart: epInfo.episodeStart,
    episodeEnd: epInfo.episodeEnd,
    isEpisode,
    isSeasonPack,
    releaseGroup,
    languages,
    audioFlags,
    editions,
    musicFormat,
    musicMedia,
    bookFormat,
    badges: badges.slice(0, 5),
  };
}

const parsedReleaseCache = new WeakMap<
  JackettSearchResult,
  ParsedReleaseInfo
>();

export function getParsedRelease(
  result: JackettSearchResult
): ParsedReleaseInfo {
  const canonical = resolveCanonicalResult(result);
  const cached = parsedReleaseCache.get(canonical);
  if (cached) return cached;
  const parsed = parseReleaseTitle(canonical.Title);
  parsedReleaseCache.set(canonical, parsed);
  return parsed;
}

export function isTvResult(result: JackettSearchResult): boolean {
  if (result.TVDBId != null) return true;
  if (result.Category?.some((id) => id >= 5000 && id < 6000)) return true;
  if (result.CategoryDesc && TV_CATEGORY_DESC_PATTERN.test(result.CategoryDesc))
    return true;
  const p = getParsedRelease(result);
  return Boolean(
    p.seasonNumber !== null ||
    p.seasonEpisode !== null ||
    p.isEpisode ||
    p.isSeasonPack
  );
}

const VIDEO_CATEGORY_DESC_PATTERN =
  /\b(movie|movies|tv|television|video|anime|hd|uhd|4k|blu-?ray|film|cinema|series|documentary)\b/i;

export function isVideoLikeResult(result: JackettSearchResult): boolean {
  if (
    result.Category?.some(
      (id) => (id >= 2000 && id < 3000) || (id >= 5000 && id < 6000)
    )
  )
    return true;
  if (
    result.CategoryDesc &&
    VIDEO_CATEGORY_DESC_PATTERN.test(result.CategoryDesc)
  )
    return true;
  const parsed = getParsedRelease(result);
  return Boolean(
    parsed.resolution ||
    parsed.source ||
    parsed.videoCodec ||
    parsed.hdr.length > 0 ||
    parsed.seasonEpisode
  );
}
