import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import {
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
  normalizeStructuredSearchParams,
} from "@/lib/structuredSearch";
import { MAX_TORZNAB_CATEGORIES } from "@/lib/torznabCategoryConstants";
import type {
  JackettSearchResult,
  QualityPresetId,
  SearchMode,
  StructuredFacetFilters,
  StructuredSearchParams,
} from "@/types/search";

export type SortField = keyof JackettSearchResult | "BestMatch";
export type SortDirection = "asc" | "desc";

export interface UrlSearchState {
  q: string;
  mode?: SearchMode | undefined;
  indexers: string[];
  categories: number[];
  fi: string[];
  f: string;
  sort: SortField;
  dir: SortDirection;
  facets: StructuredFacetFilters;
  qualityPreset?: QualityPresetId | undefined;
  structured?: StructuredSearchParams | undefined;
}

export const DEFAULT_SORT_FIELD: SortField = "Seeders";
export const DEFAULT_SORT_DIR: SortDirection = "desc";

export function createDefaultUrlSearchState(): UrlSearchState {
  return {
    q: "",
    indexers: [],
    categories: [],
    fi: [],
    f: "",
    sort: DEFAULT_SORT_FIELD,
    dir: DEFAULT_SORT_DIR,
    qualityPreset: DEFAULT_QUALITY_PRESET,
    structured: { ...DEFAULT_STRUCTURED_SEARCH_PARAMS },
    facets: { ...DEFAULT_FACET_FILTERS },
  };
}

export function splitCsvParam(raw: string | null): string[] {
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );
}

export function parseCategoryIdsParam(raw: string | null): number[] {
  return Array.from(
    new Set(
      splitCsvParam(raw)
        .map((v) => Number(v))
        .filter((n) => Number.isInteger(n) && n > 0)
    )
  ).slice(0, MAX_TORZNAB_CATEGORIES);
}

/**
 * Lightweight cold-start URL reader used by the landing shell so empty landing
 * URLs never pull the full URL parser/serializer into the entry bundle.
 */
export function readBootstrapUrlSearchState(search: string): {
  state: UrlSearchState;
  hasQueryParams: boolean;
} {
  const base = createDefaultUrlSearchState();
  if (!search || search === "?") {
    return { state: base, hasQueryParams: false };
  }
  const params = new URLSearchParams(search);
  const q = (params.get("q") ?? "").trim();
  const mode: SearchMode | undefined =
    params.get("mode") === "browse" ? "browse" : undefined;
  const indexers = splitCsvParam(params.get("indexers"));
  const categories = parseCategoryIdsParam(params.get("cat"));
  const structured = normalizeStructuredSearchParams({
    searchType:
      (params.get("type") as StructuredSearchParams["searchType"]) ?? "search",
    imdbId: params.get("imdb") ?? "",
    tmdbId: params.get("tmdb") ?? "",
    tvdbId: params.get("tvdb") ?? "",
    season: params.get("season") ?? "",
    ep: params.get("ep") ?? "",
    year: params.get("syear") ?? "",
    artist: params.get("artist") ?? "",
    album: params.get("album") ?? "",
    author: params.get("author") ?? "",
    title: params.get("stitle") ?? "",
  });

  return {
    hasQueryParams: true,
    state: {
      ...base,
      q,
      ...(mode ? { mode } : {}),
      ...(mode === "browse" ? { sort: "PublishDate" as SortField } : {}),
      indexers,
      categories,
      structured,
    },
  };
}

export function stripUrlQueryParams(): void {
  if (typeof window === "undefined" || !window.location.search) return;
  const cleanUrl = `${window.location.pathname}${window.location.hash}`;
  window.history.replaceState(null, "", cleanUrl);
}
