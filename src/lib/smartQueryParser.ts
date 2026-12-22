import {
  normalizeImdbId,
  normalizePositiveIntString,
} from "@/lib/structuredSearch";
import type { SearchType, StructuredSearchParams } from "@/types/search";

export interface ParsedMediaUrl {
  provider: "imdb" | "tmdb" | "tvdb";
  id: string;
  searchType: Exclude<SearchType, "search">;
  ambiguousMediaType: boolean;
  isUrl: boolean;
  label: string;
}

export interface SmartQuerySuggestion {
  kind: "media_id" | "tv_episode" | "tv_season" | "movie_year";
  key: string;
  summary: string;
  cleanedQuery: string;
  nextParams: StructuredSearchParams;
  ambiguousMediaType?: boolean;
}

const IMDB_URL_RE =
  /^(?:https?:\/\/)?(?:www\.|m\.)?imdb\.com\/title\/(tt\d{5,10})(?:[/?#].*)?$/i;
const BARE_IMDB_RE = /^tt\d{5,10}$/i;
const TMDB_URL_RE =
  /^(?:https?:\/\/)?(?:www\.)?themoviedb\.org\/(movie|tv)\/(\d+)(?:[-/?#].*)?$/i;
const TVDB_SERIES_URL_RE =
  /^(?:https?:\/\/)?(?:www\.)?thetvdb\.com\/(?:dereferrer\/)?series\/(\d+)(?:[/?#].*)?$/i;
const TVDB_QUERY_URL_RE =
  /^(?:https?:\/\/)?(?:www\.)?thetvdb\.com\/.*[?&]id=(\d+)(?:&.*)?$/i;

const TV_SE_RE = /\bS(\d{1,2})E(\d{1,3})\b/i;
const TV_X_RE = /\b(\d{1,2})x(\d{1,3})\b/i;
const TV_SEASON_ONLY_RE = /\b(?:S(\d{1,2})|Season\s+(\d{1,2}))\b/i;
const TRAILING_YEAR_RE = /^(.+?)\s+(?:\()?((?:19|20)\d{2})(?:\))?\s*$/;

export function parseMediaUrl(raw: string): ParsedMediaUrl | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const imdbUrlMatch = IMDB_URL_RE.exec(trimmed);
  if (imdbUrlMatch?.[1]) {
    const id = normalizeImdbId(imdbUrlMatch[1]);
    if (!id) return null;
    return {
      provider: "imdb",
      id,
      searchType: "movie",
      ambiguousMediaType: true,
      isUrl: true,
      label: `IMDb ${id}`,
    };
  }

  if (BARE_IMDB_RE.test(trimmed)) {
    const id = normalizeImdbId(trimmed);
    if (!id) return null;
    return {
      provider: "imdb",
      id,
      searchType: "movie",
      ambiguousMediaType: true,
      isUrl: false,
      label: `IMDb ${id}`,
    };
  }

  const tmdbMatch = TMDB_URL_RE.exec(trimmed);
  if (tmdbMatch?.[1] && tmdbMatch?.[2]) {
    const id = normalizePositiveIntString(tmdbMatch[2], 1, 999999999);
    if (!id) return null;
    const isTv = tmdbMatch[1].toLowerCase() === "tv";
    return {
      provider: "tmdb",
      id,
      searchType: isTv ? "tvsearch" : "movie",
      ambiguousMediaType: false,
      isUrl: true,
      label: isTv ? `TMDb TV #${id}` : `TMDb Movie #${id}`,
    };
  }

  const tvdbMatch =
    TVDB_SERIES_URL_RE.exec(trimmed) ?? TVDB_QUERY_URL_RE.exec(trimmed);
  if (tvdbMatch?.[1]) {
    const id = normalizePositiveIntString(tvdbMatch[1], 1, 999999999);
    if (!id) return null;
    return {
      provider: "tvdb",
      id,
      searchType: "tvsearch",
      ambiguousMediaType: false,
      isUrl: true,
      label: `TVDB #${id}`,
    };
  }

  return null;
}

export function applyParsedMediaUrl(
  parsed: ParsedMediaUrl,
  current: StructuredSearchParams,
  overrideSearchType?: Exclude<SearchType, "search">
): StructuredSearchParams {
  const nextType = overrideSearchType ?? parsed.searchType;
  return {
    ...current,
    searchType: nextType,
    imdbId: parsed.provider === "imdb" ? parsed.id : current.imdbId,
    tmdbId: parsed.provider === "tmdb" ? parsed.id : current.tmdbId,
    tvdbId: parsed.provider === "tvdb" ? parsed.id : current.tvdbId,
  };
}

export function parseSmartQuery(
  rawQuery: string,
  currentStructured: StructuredSearchParams
): SmartQuerySuggestion | null {
  const trimmed = rawQuery.trim();
  if (!trimmed) return null;

  // 1. Media URL or bare IMDb ID
  const media = parseMediaUrl(trimmed);
  if (media) {
    const alreadySet =
      (media.provider === "imdb" && currentStructured.imdbId === media.id) ||
      (media.provider === "tmdb" && currentStructured.tmdbId === media.id) ||
      (media.provider === "tvdb" && currentStructured.tvdbId === media.id);
    if (alreadySet) return null;
    return {
      kind: "media_id",
      key: `media:${media.provider}:${media.id}`,
      summary: `Use ${media.label}`,
      cleanedQuery: "",
      nextParams: applyParsedMediaUrl(media, currentStructured),
      ambiguousMediaType: media.ambiguousMediaType,
    };
  }

  // 2. TV SxxEyy or NxNN
  const hasTvFields = Boolean(currentStructured.season || currentStructured.ep);
  const seMatch = TV_SE_RE.exec(trimmed) ?? TV_X_RE.exec(trimmed);
  if (seMatch?.[1] && seMatch?.[2] && !hasTvFields) {
    const season = String(Number(seMatch[1]));
    const ep = String(Number(seMatch[2]));
    const cleaned = trimmed
      .replace(seMatch[0], " ")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length >= 2) {
      return {
        kind: "tv_episode",
        key: `tv:${cleaned.toLowerCase()}:s${season}e${ep}`,
        summary: `TV Search: "${cleaned}" · S${season.padStart(2, "0")}E${ep.padStart(2, "0")}`,
        cleanedQuery: cleaned,
        nextParams: {
          ...currentStructured,
          searchType: "tvsearch",
          season,
          ep,
        },
      };
    }
  }

  // 3. TV Season-only (e.g. "Severance S02" or "Severance Season 2")
  const seasonMatch = TV_SEASON_ONLY_RE.exec(trimmed);
  const rawSeason = seasonMatch?.[1] ?? seasonMatch?.[2];
  if (seasonMatch && rawSeason && !hasTvFields) {
    const season = String(Number(rawSeason));
    const cleaned = trimmed
      .replace(seasonMatch[0], " ")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length >= 2) {
      return {
        kind: "tv_season",
        key: `tv:${cleaned.toLowerCase()}:s${season}`,
        summary: `TV Search: "${cleaned}" · Season ${season}`,
        cleanedQuery: cleaned,
        nextParams: {
          ...currentStructured,
          searchType: "tvsearch",
          season,
          ep: "",
        },
      };
    }
  }

  // 4. Trailing 4-digit movie year (1900-2099)
  if (
    !currentStructured.year &&
    currentStructured.searchType !== "tvsearch" &&
    !hasTvFields
  ) {
    const yearMatch = TRAILING_YEAR_RE.exec(trimmed);
    if (yearMatch?.[1] && yearMatch?.[2]) {
      const cleaned = yearMatch[1].trim();
      const year = yearMatch[2];
      if (cleaned.length >= 2 && !/^\d+$/.test(cleaned)) {
        return {
          kind: "movie_year",
          key: `movie:${cleaned.toLowerCase()}:${year}`,
          summary: `Movie Search: "${cleaned}" · ${year}`,
          cleanedQuery: cleaned,
          nextParams: {
            ...currentStructured,
            searchType: "movie",
            year,
          },
        };
      }
    }
  }

  return null;
}

export function extractMediaIdFromField(
  field: "imdb" | "tmdb" | "tvdb",
  raw: string
): { normalized: string; valid: boolean; hint?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { normalized: "", valid: true };

  const parsedUrl = parseMediaUrl(trimmed);
  if (parsedUrl && parsedUrl.provider === field) {
    return { normalized: parsedUrl.id, valid: true };
  }

  if (field === "imdb") {
    const normalized = normalizeImdbId(trimmed);
    return normalized
      ? { normalized, valid: true }
      : {
          normalized: trimmed,
          valid: false,
          hint: "Use tt1234567 or an IMDb title URL",
        };
  }

  const normalized = normalizePositiveIntString(trimmed, 1, 999999999);
  if (normalized) {
    return { normalized, valid: true };
  }

  return {
    normalized: trimmed,
    valid: false,
    hint:
      field === "tmdb"
        ? "Numeric ID or TMDb URL"
        : "Numeric ID or TVDB series URL",
  };
}
