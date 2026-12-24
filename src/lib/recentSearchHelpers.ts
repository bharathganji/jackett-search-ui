import type { RecentSearchEntry } from "@/hooks/useRecentSearches";
import {
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
  normalizeStructuredSearchParams,
} from "@/lib/structuredSearch";
import {
  type UrlSearchState,
  createDefaultUrlSearchState,
} from "@/lib/urlSearchStateDefaults";
import type { StructuredSearchParams } from "@/types/search";

export function hasActiveStructuredParams(
  params?: StructuredSearchParams | null
): boolean {
  if (!params) return false;
  const n = normalizeStructuredSearchParams(params);
  return Boolean(
    n.searchType !== "search" ||
    n.imdbId ||
    n.tmdbId ||
    n.tvdbId ||
    n.season ||
    n.ep ||
    n.year
  );
}

export function formatSeasonEp(season?: string, ep?: string): string | null {
  if (!season && !ep) return null;
  const sPart = season ? `S${season.padStart(2, "0")}` : "";
  const ePart = ep ? `E${ep.padStart(2, "0")}` : "";
  return `${sPart}${ePart}`;
}

export function formatStructuredSummary(
  query: string,
  params?: StructuredSearchParams | null
): string {
  const trimmedQ = query.trim();
  const n = normalizeStructuredSearchParams(params);
  const parts: string[] = [];

  if (n.searchType === "movie") {
    parts.push("Movies");
  } else if (n.searchType === "tvsearch") {
    parts.push("TV");
  }

  if (n.imdbId) parts.push(n.imdbId);
  if (n.tmdbId) parts.push(`TMDb:${n.tmdbId}`);
  if (n.tvdbId) parts.push(`TVDB:${n.tvdbId}`);

  const se = formatSeasonEp(n.season, n.ep);
  if (se) parts.push(se);
  if (n.year) parts.push(n.year);

  if (trimmedQ && parts.length > 0) {
    return `${trimmedQ} (${parts.join(" · ")})`;
  }
  if (trimmedQ) return trimmedQ;
  if (parts.length > 0) return parts.join(" · ");
  return "";
}

export function formatRecentEntryLabel(
  entry: Pick<RecentSearchEntry, "query" | "structured">
): string {
  const trimmedQ = entry.query.trim();
  if (trimmedQ) return trimmedQ;
  return formatStructuredSummary("", entry.structured) || "Structured search";
}

export function buildRecentEntryKey(
  entry: Pick<
    RecentSearchEntry,
    "query" | "structured" | "categories" | "indexers"
  >
): string {
  const q = entry.query.trim().toLowerCase();
  const n = entry.structured
    ? normalizeStructuredSearchParams(entry.structured)
    : DEFAULT_STRUCTURED_SEARCH_PARAMS;

  const sParts: string[] = [];
  if (n.searchType !== "search") sParts.push(`t=${n.searchType}`);
  if (n.imdbId) sParts.push(`imdb=${n.imdbId.toLowerCase()}`);
  if (n.tmdbId) sParts.push(`tmdb=${n.tmdbId}`);
  if (n.tvdbId) sParts.push(`tvdb=${n.tvdbId}`);
  if (n.season) sParts.push(`s=${n.season}`);
  if (n.ep) sParts.push(`ep=${n.ep}`);
  if (n.year) sParts.push(`y=${n.year}`);

  const cats = entry.categories
    ? [...new Set(entry.categories)].sort((a, b) => a - b).join(",")
    : "";
  const idxs = entry.indexers
    ? [...new Set(entry.indexers.map((id) => id.trim().toLowerCase()))]
        .filter(Boolean)
        .sort()
        .join(",")
    : "";

  return [
    `q:${q}`,
    sParts.length > 0 ? `s:${sParts.join("&")}` : "",
    cats ? `c:${cats}` : "",
    idxs ? `i:${idxs}` : "",
  ]
    .filter(Boolean)
    .join("|");
}

export function recentEntryToUrlSearchState(
  entry: RecentSearchEntry
): UrlSearchState {
  const base = createDefaultUrlSearchState();
  return {
    ...base,
    q: entry.query.trim(),
    categories: entry.categories ? [...entry.categories] : [],
    indexers: entry.indexers ? [...entry.indexers] : [],
    structured: entry.structured
      ? normalizeStructuredSearchParams(entry.structured)
      : DEFAULT_STRUCTURED_SEARCH_PARAMS,
  };
}
