import type { RecentSearchEntry } from "@/hooks/useRecentSearches";
import {
  buildRecentEntryKey,
  formatRecentEntryLabel,
  formatSeasonEp,
  formatStructuredSummary,
  hasActiveStructuredParams,
  recentEntryToUrlSearchState,
} from "@/lib/recentSearchHelpers";
import { normalizeStructuredSearchParams } from "@/lib/structuredSearch";
import { getTorznabCategoryLabel } from "@/lib/torznabCategories";
import type { UrlSearchState } from "@/lib/urlSearchStateDefaults";
import type { StructuredSearchParams } from "@/types/search";

export {
  buildRecentEntryKey,
  formatRecentEntryLabel,
  formatStructuredSummary,
  hasActiveStructuredParams,
  recentEntryToUrlSearchState,
};

export interface StructuredParamChip {
  key: string;
  label: string;
  value: string;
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
