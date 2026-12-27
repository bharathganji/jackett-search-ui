import type { JackettSearchResult } from "@/types/search";

export const RELEASE_MUSIC_FORMAT_OPTIONS = [
  "24-bit FLAC",
  "FLAC",
  "ALAC",
  "MP3 320",
  "V0",
  "AAC",
  "Opus",
] as const;

export const RELEASE_MUSIC_MEDIA_OPTIONS = [
  "WEB",
  "CD",
  "Vinyl",
  "SACD",
] as const;

export const RELEASE_BOOK_FORMAT_OPTIONS = [
  "EPUB",
  "PDF",
  "M4B",
  "AZW3",
  "MOBI",
  "CBZ",
  "CBR",
] as const;

export interface ExtractedAudioBookMeta {
  musicFormat: string | null;
  musicMedia: string | null;
  bookFormat: string | null;
}

const SEP_START = "(?:^|[\\s._\\-([/])";
const SEP_END = "(?:$|[\\s._\\-)\\]/])";

const MUSIC_FORMAT_RULES: Array<{ label: string; regex: RegExp }> = [
  {
    label: "24-bit FLAC",
    regex: new RegExp(
      `${SEP_START}(?:24[.\\s_-]?bit[.\\s_-]?flac|flac[.\\s_-]?24[.\\s_-]?bit|24[/-](?:44\\.1|48|88\\.2|96|192)(?:khz)?[.\\s_-]*flac|flac[.\\s_-]*24[/-](?:44\\.1|48|88\\.2|96|192))${SEP_END}`,
      "i"
    ),
  },
  {
    label: "FLAC",
    regex: new RegExp(`${SEP_START}flac${SEP_END}`, "i"),
  },
  {
    label: "ALAC",
    regex: new RegExp(`${SEP_START}alac${SEP_END}`, "i"),
  },
  {
    label: "MP3 320",
    regex: new RegExp(
      `${SEP_START}(?:mp3[.\\s_-]*320(?:kbps)?|320[.\\s_-]*kbps(?:[.\\s_-]*mp3)?|cbr[.\\s_-]*320)${SEP_END}`,
      "i"
    ),
  },
  {
    label: "V0",
    regex: new RegExp(
      `${SEP_START}(?:mp3[.\\s_-]*)?v0(?:[.\\s_-]*vbr)?${SEP_END}`,
      "i"
    ),
  },
  {
    label: "Opus",
    regex: new RegExp(`${SEP_START}opus${SEP_END}`, "i"),
  },
  {
    label: "AAC",
    regex: new RegExp(
      `${SEP_START}aac(?:[.\\s_-]?(?:256|320))?${SEP_END}`,
      "i"
    ),
  },
];

const MUSIC_MEDIA_RULES: Array<{ label: string; regex: RegExp }> = [
  {
    label: "Vinyl",
    regex: new RegExp(`${SEP_START}(?:vinyl|lp|2lp|3lp)${SEP_END}`, "i"),
  },
  {
    label: "SACD",
    regex: new RegExp(`${SEP_START}sacd${SEP_END}`, "i"),
  },
  {
    label: "CD",
    regex: new RegExp(
      `${SEP_START}(?:cd|cdrip|cd-?r|2cd|3cd|cdm|cds)${SEP_END}`,
      "i"
    ),
  },
  {
    label: "WEB",
    regex: new RegExp(`${SEP_START}web(?!-?(?:dl|rip))${SEP_END}`, "i"),
  },
];

const BOOK_FORMAT_RULES: Array<{ label: string; regex: RegExp }> = [
  { label: "EPUB", regex: new RegExp(`${SEP_START}epub${SEP_END}`, "i") },
  { label: "PDF", regex: new RegExp(`${SEP_START}pdf${SEP_END}`, "i") },
  { label: "M4B", regex: new RegExp(`${SEP_START}m4b${SEP_END}`, "i") },
  { label: "AZW3", regex: new RegExp(`${SEP_START}azw3${SEP_END}`, "i") },
  { label: "MOBI", regex: new RegExp(`${SEP_START}mobi${SEP_END}`, "i") },
  { label: "CBZ", regex: new RegExp(`${SEP_START}cbz${SEP_END}`, "i") },
  { label: "CBR", regex: new RegExp(`${SEP_START}cbr${SEP_END}`, "i") },
];

export function extractAudioBookMetadata(
  title: string
): ExtractedAudioBookMeta {
  if (!title) {
    return { musicFormat: null, musicMedia: null, bookFormat: null };
  }

  let musicFormat: string | null = null;
  for (const rule of MUSIC_FORMAT_RULES) {
    if (rule.regex.test(title)) {
      musicFormat = rule.label;
      break;
    }
  }

  let musicMedia: string | null = null;
  for (const rule of MUSIC_MEDIA_RULES) {
    if (rule.regex.test(title)) {
      musicMedia = rule.label;
      break;
    }
  }

  let bookFormat: string | null = null;
  for (const rule of BOOK_FORMAT_RULES) {
    if (rule.regex.test(title)) {
      bookFormat = rule.label;
      break;
    }
  }

  return { musicFormat, musicMedia, bookFormat };
}

const AUDIO_CATEGORY_DESC_PATTERN =
  /\b(audio|music|mp3|flac|lossless|album|discography|audiobook|soundtrack)\b/i;

const BOOK_CATEGORY_DESC_PATTERN =
  /\b(books?|e-?books?|comics?|magazines?|manga|audiobooks?)\b/i;

const VIDEO_TOKEN_PATTERN =
  /(?:^|[\s._\-([/])(?:2160p|1080p|720p|480p|576p|4k|uhd|blu-?ray|bdrip|brrip|web-?dl|web-?rip|hdtv|dvd-?rip|remux|hevc|x265|h\.?265|x264|h\.?264|av1|xvid|mkv|mp4|s\d{1,2}e\d{1,3})(?:$|[\s._\-)\]/])/i;

function hasCategoryInRange(
  categories: number[] | null | undefined,
  min: number,
  maxExclusive: number
): boolean {
  if (!Array.isArray(categories)) return false;
  for (const catId of categories) {
    if (catId >= min && catId < maxExclusive) {
      return true;
    }
  }
  return false;
}

export function isAudioResult(result: JackettSearchResult): boolean {
  if (hasCategoryInRange(result.Category, 3000, 4000)) {
    return true;
  }
  if (
    hasCategoryInRange(result.Category, 2000, 3000) ||
    hasCategoryInRange(result.Category, 5000, 6000)
  ) {
    return false;
  }
  if (
    result.CategoryDesc &&
    AUDIO_CATEGORY_DESC_PATTERN.test(result.CategoryDesc)
  ) {
    return true;
  }
  if (VIDEO_TOKEN_PATTERN.test(result.Title)) {
    return false;
  }
  const meta = extractAudioBookMetadata(result.Title);
  return Boolean(meta.musicFormat || meta.musicMedia);
}

export function isBookResult(result: JackettSearchResult): boolean {
  if (hasCategoryInRange(result.Category, 7000, 8000)) {
    return true;
  }
  if (
    hasCategoryInRange(result.Category, 2000, 3000) ||
    hasCategoryInRange(result.Category, 5000, 6000)
  ) {
    return false;
  }
  if (
    result.CategoryDesc &&
    BOOK_CATEGORY_DESC_PATTERN.test(result.CategoryDesc)
  ) {
    return true;
  }
  if (VIDEO_TOKEN_PATTERN.test(result.Title)) {
    return false;
  }
  const meta = extractAudioBookMetadata(result.Title);
  return Boolean(meta.bookFormat);
}
