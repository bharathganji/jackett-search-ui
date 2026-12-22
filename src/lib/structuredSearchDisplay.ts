import type { RecentSearchEntry } from "@/hooks/useRecentSearches";
import {
  type UrlSearchState,
  parseUrlSearchState,
} from "@/hooks/useUrlSearchState";
import {
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
  normalizeStructuredSearchParams,
} from "@/lib/structuredSearch";
import { getTorznabCategoryLabel } from "@/lib/torznabCategories";
import type { StructuredSearchParams } from "@/types/search";

export interface StructuredParamChip {
  key: string;
  label: string;
  value: string;
}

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

export function getStructuredParamChips(
  params?: StructuredSearchParams | null
): StructuredParamChip[] {
  if (!params) return [];
  const n = normalizeStructuredSearchParams(params);
  const chips: StructuredParamChip[] = [];

  if (n.searchType === "movie") {
    chips.push({ key: "mode", label: "Mode", value: "Movies" });
  } else if (n.searchType === "tvsearch") {
    chips.push({ key: "mode", label: "Mode", value: "TV" });
  }
  if (n.imdbId) {
    chips.push({ key: "imdbId", label: "IMDb", value: n.imdbId });
  }
  if (n.tmdbId) {
    chips.push({ key: "tmdbId", label: "TMDb", value: n.tmdbId });
  }
  if (n.tvdbId) {
    chips.push({ key: "tvdbId", label: "TVDB", value: n.tvdbId });
  }
  if (n.season) {
    chips.push({ key: "season", label: "Season", value: n.season });
  }
  if (n.ep) {
    chips.push({ key: "ep", label: "Ep", value: n.ep });
  }
  if (n.year) {
    chips.push({ key: "year", label: "Year", value: n.year });
  }

  return chips;
}

function formatSeasonEp(season?: string, ep?: string): string | null {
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

export function getRecentEntryScopeBadges(
  entry: Pick<
    RecentSearchEntry,
    "query" | "structured" | "categories" | "indexers"
  >
): string[] {
  const badges: string[] = [];
  const hasText = Boolean(entry.query.trim());
  const n = entry.structured
    ? normalizeStructuredSearchParams(entry.structured)
    : null;

  if (n && hasActiveStructuredParams(n)) {
    if (n.searchType === "movie") badges.push("Movies");
    else if (n.searchType === "tvsearch") badges.push("TV");

    if (hasText) {
      if (n.imdbId) badges.push(n.imdbId);
      if (n.tmdbId) badges.push(`TMDb:${n.tmdbId}`);
      if (n.tvdbId) badges.push(`TVDB:${n.tvdbId}`);
      const se = formatSeasonEp(n.season, n.ep);
      if (se) badges.push(se);
      if (n.year) badges.push(n.year);
    }
  }

  if (entry.categories && entry.categories.length > 0) {
    const first = getTorznabCategoryLabel(entry.categories[0]!);
    const catBadge =
      entry.categories.length === 1
        ? first
        : `${first} +${entry.categories.length - 1}`;
    if (!badges.includes(catBadge)) {
      badges.push(catBadge);
    }
  }

  if (entry.indexers && entry.indexers.length > 0) {
    badges.push(
      `${entry.indexers.length} indexer${entry.indexers.length === 1 ? "" : "s"}`
    );
  }

  return badges;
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
  const base = parseUrlSearchState("");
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

export interface SearchSuggestionCandidate<TRecipe = unknown> {
  text: string;
  kind: "saved" | "recent";
  recipe?: TRecipe | undefined;
  recentEntry?: RecentSearchEntry | undefined;
  badges?: string[] | undefined;
}

export function buildSearchSuggestions<
  TRecipe extends { name: string; state: UrlSearchState },
>(
  query: string,
  recentEntries: RecentSearchEntry[],
  savedSearches: TRecipe[],
  includeSaved: boolean,
  maxSuggestions = 10
): Array<SearchSuggestionCandidate<TRecipe>> {
  const needle = query.trim().toLowerCase();
  const items: Array<SearchSuggestionCandidate<TRecipe>> = [];
  const seenRecent = new Set<string>();

  if (includeSaved && savedSearches.length > 0) {
    for (const recipe of savedSearches) {
      const nameMatch = recipe.name.toLowerCase().includes(needle);
      const qMatch = recipe.state.q.toLowerCase().includes(needle);
      const structuredMatch = formatStructuredSummary(
        "",
        recipe.state.structured
      )
        .toLowerCase()
        .includes(needle);
      if (!needle || nameMatch || qMatch || structuredMatch) {
        items.push({ kind: "saved", text: recipe.name, recipe });
      }
      if (items.length >= 5) break;
    }
  }

  for (const entry of recentEntries) {
    const label = formatRecentEntryLabel(entry);
    const badges = getRecentEntryScopeBadges(entry);
    const haystack = `${label} ${badges.join(" ")}`.toLowerCase();
    if (!needle || haystack.includes(needle)) {
      const key = buildRecentEntryKey(entry);
      if (!seenRecent.has(key)) {
        seenRecent.add(key);
        items.push({ kind: "recent", text: label, recentEntry: entry, badges });
      }
    }
    if (items.length >= maxSuggestions) return items;
  }

  return items;
}
