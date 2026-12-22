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
};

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
  const searchType: SearchType =
    params.searchType === "movie" || params.searchType === "tvsearch"
      ? params.searchType
      : "search";
  const imdbId = normalizeImdbId(params.imdbId ?? "");
  const tmdbId = normalizePositiveIntString(params.tmdbId ?? "", 1, 999999999);
  const tvdbId = normalizePositiveIntString(params.tvdbId ?? "", 1, 999999999);
  const season = normalizePositiveIntString(params.season ?? "", 0, 9999);
  const ep = normalizePositiveIntString(params.ep ?? "", 0, 99999);
  const year = normalizePositiveIntString(
    params.year ?? "",
    SEARCH_YEAR_MIN,
    SEARCH_YEAR_MAX
  );
  return { searchType, imdbId, tmdbId, tvdbId, season, ep, year };
}

export function hasStructuredMediaId(
  params?: Partial<StructuredSearchParams> | null
): boolean {
  const norm = normalizeStructuredSearchParams(params);
  return Boolean(norm.imdbId || norm.tmdbId || norm.tvdbId);
}

function hasAnyStructuredParam(
  params?: Partial<StructuredSearchParams> | null
): boolean {
  const norm = normalizeStructuredSearchParams(params);
  return Boolean(
    norm.searchType !== "search" ||
    norm.imdbId ||
    norm.tmdbId ||
    norm.tvdbId ||
    norm.season ||
    norm.ep ||
    norm.year
  );
}

export const hasStructuredSearchParams = hasAnyStructuredParam;
