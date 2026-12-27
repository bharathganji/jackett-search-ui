import type { SearchType, StructuredSearchParams } from "@/types/search";

export const SEARCH_YEAR_MIN = 1870;
export const SEARCH_YEAR_MAX = 2100;

const DEFAULT_STRUCTURED_SEARCH: StructuredSearchParams = {
  searchType: "search",
  imdbId: "",
  tmdbId: "",
  tvdbId: "",
  season: "",
  ep: "",
  year: "",
  artist: "",
  album: "",
  author: "",
  title: "",
};

const MAX_STRUCTURED_TEXT_LENGTH = 128;

function normalizeStructuredText(raw: string | undefined): string {
  if (!raw) return "";
  return Array.from(raw, (ch) => {
    const code = ch.charCodeAt(0);
    return code >= 32 && code !== 127 ? ch : "";
  })
    .join("")
    .trim()
    .slice(0, MAX_STRUCTURED_TEXT_LENGTH);
}

export const DEFAULT_STRUCTURED_SEARCH_PARAMS = DEFAULT_STRUCTURED_SEARCH;

export function normalizeImdbId(
  raw: string | number | null | undefined
): string {
  if (raw === null || raw === undefined) return "";

  let rawDigits: string;
  if (typeof raw === "number") {
    if (!Number.isInteger(raw) || raw <= 0) return "";
    rawDigits = String(raw);
  } else {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    const urlMatch = /imdb\.com\/title\/(tt\d{5,10})/i.exec(trimmed);
    const candidate = urlMatch?.[1] ?? trimmed;
    const match = /^(?:tt)?(\d+)$/i.exec(candidate);
    if (!match?.[1]) return "";
    rawDigits = match[1];
  }

  if (rawDigits.length < 5 || rawDigits.length > 10) {
    return "";
  }

  const stripped = rawDigits.replace(/^0+/, "");
  if (!stripped) {
    return "";
  }

  const canonicalDigits =
    stripped.length < 7 ? stripped.padStart(7, "0") : stripped;
  if (canonicalDigits.length > 10) {
    return "";
  }

  return `tt${canonicalDigits}`;
}

export function normalizePositiveIntString(
  raw: string,
  min: number,
  max: number
): string {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return "";
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < min || num > max) return "";
  return String(num);
}

export function normalizeStructuredSearchParams(
  params?: Partial<StructuredSearchParams> | null
): StructuredSearchParams {
  if (!params) return { ...DEFAULT_STRUCTURED_SEARCH };
  const t = params.searchType;
  const searchType: SearchType =
    t === "movie" || t === "tvsearch" || t === "music" || t === "book"
      ? t
      : "search";
  return {
    searchType,
    imdbId: normalizeImdbId(params.imdbId),
    tmdbId: normalizePositiveIntString(params.tmdbId ?? "", 1, 999999999),
    tvdbId: normalizePositiveIntString(params.tvdbId ?? "", 1, 999999999),
    season: normalizePositiveIntString(params.season ?? "", 0, 9999),
    ep: normalizePositiveIntString(params.ep ?? "", 0, 99999),
    year: normalizePositiveIntString(
      params.year ?? "",
      SEARCH_YEAR_MIN,
      SEARCH_YEAR_MAX
    ),
    artist: normalizeStructuredText(params.artist),
    album: normalizeStructuredText(params.album),
    author: normalizeStructuredText(params.author),
    title: normalizeStructuredText(params.title),
  };
}

export function hasStructuredMediaId(
  params?: Partial<StructuredSearchParams> | null
): boolean {
  const norm = normalizeStructuredSearchParams(params);
  return Boolean(
    norm.imdbId ||
    norm.tmdbId ||
    norm.tvdbId ||
    norm.artist ||
    norm.album ||
    norm.author ||
    norm.title
  );
}

function hasAnyStructuredParam(
  params?: Partial<StructuredSearchParams> | null
): boolean {
  const norm = normalizeStructuredSearchParams(params);
  return Boolean(
    norm.searchType !== "search" ||
    norm.season ||
    norm.ep ||
    norm.year ||
    hasStructuredMediaId(norm)
  );
}

export const hasStructuredSearchParams = hasAnyStructuredParam;
