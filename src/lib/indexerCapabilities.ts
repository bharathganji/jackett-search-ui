import type { Indexer, IndexerSelectionState } from "@/types/indexer";
import type { StructuredSearchParams } from "@/types/search";

export type CapabilityFilterKey =
  "imdb" | "tmdb" | "tvdb" | "tv" | "music" | "book";

export interface CapabilityBadge {
  key: CapabilityFilterKey;
  label: string;
}

export const CAPABILITY_FILTER_OPTIONS: ReadonlyArray<{
  key: CapabilityFilterKey;
  label: string;
}> = [
  { key: "imdb", label: "IMDb" },
  { key: "tmdb", label: "TMDb" },
  { key: "tvdb", label: "TVDB" },
  { key: "tv", label: "TV" },
  { key: "music", label: "Music" },
  { key: "book", label: "Book" },
];

const MODE_KEY_ALIASES: Record<string, readonly string[]> = {
  search: ["search"],
  movie_search: ["movie_search", "movie-search"],
  "movie-search": ["movie_search", "movie-search"],
  tv_search: ["tv_search", "tv-search"],
  "tv-search": ["tv_search", "tv-search"],
  music_search: ["music_search", "music-search"],
  "music-search": ["music_search", "music-search"],
  book_search: ["book_search", "book-search"],
  "book-search": ["book_search", "book-search"],
};

function getNormalizedParams(
  caps: Record<string, string[]> | null | undefined,
  modeKey: string
): Set<string> {
  if (!caps || typeof caps !== "object") return new Set();
  const aliases = MODE_KEY_ALIASES[modeKey] ?? [modeKey];
  const params = new Set<string>();
  for (const key of aliases) {
    const raw = caps[key];
    if (!Array.isArray(raw)) continue;
    for (const p of raw) {
      const normalized = p.trim().toLowerCase();
      if (normalized) params.add(normalized);
    }
  }
  return params;
}

export function indexerMatchesCapability(
  indexer: Pick<Indexer, "search_capabilities">,
  capability: CapabilityFilterKey
): boolean {
  const caps = indexer.search_capabilities;
  if (!caps || typeof caps !== "object") return false;

  const movieParams = getNormalizedParams(caps, "movie_search");
  const tvParams = getNormalizedParams(caps, "tv_search");
  const musicParams = getNormalizedParams(caps, "music_search");
  const bookParams = getNormalizedParams(caps, "book_search");

  switch (capability) {
    case "imdb":
      return movieParams.has("imdbid") || tvParams.has("imdbid");
    case "tmdb":
      return movieParams.has("tmdbid") || tvParams.has("tmdbid");
    case "tvdb":
      return tvParams.has("tvdbid");
    case "tv":
      return tvParams.size > 0;
    case "music":
      return musicParams.size > 0;
    case "book":
      return bookParams.size > 0;
  }
}

export function getIndexerCapabilityBadges(
  indexer: Pick<Indexer, "search_capabilities">
): {
  badges: CapabilityBadge[];
  fullTooltip: string;
} {
  const caps = indexer.search_capabilities;
  if (!caps || typeof caps !== "object") {
    return { badges: [], fullTooltip: "" };
  }

  const badges: CapabilityBadge[] = [];
  for (const opt of CAPABILITY_FILTER_OPTIONS) {
    if (indexerMatchesCapability(indexer, opt.key)) {
      badges.push({ key: opt.key, label: opt.label });
    }
  }

  const tooltipParts: string[] = [];
  for (const [mode, params] of Object.entries(caps)) {
    if (!Array.isArray(params) || params.length === 0) continue;
    tooltipParts.push(`${mode}: ${params.join(", ")}`);
  }

  return {
    badges,
    fullTooltip: tooltipParts.join(" · "),
  };
}

export interface CapableIndexersSummary {
  capableIds: string[];
  totalWithCapabilities: number;
  requirementLabel: string;
}

export function getCapableIndexersForStructuredParams(
  indexers: readonly Indexer[],
  params: StructuredSearchParams
): CapableIndexersSummary {
  if (params.searchType === "search") {
    return {
      capableIds: indexers.map((i) => i.id),
      totalWithCapabilities: indexers.length,
      requirementLabel: "All search",
    };
  }

  const modeKey =
    params.searchType === "movie"
      ? "movie_search"
      : params.searchType === "tvsearch"
        ? "tv_search"
        : params.searchType === "music"
          ? "music_search"
          : "book_search";

  const requiredParams: string[] = [];
  if (params.searchType === "movie" || params.searchType === "tvsearch") {
    if (params.imdbId.trim()) requiredParams.push("imdbid");
    if (params.tmdbId.trim()) requiredParams.push("tmdbid");
  }
  if (params.searchType === "tvsearch") {
    if (params.tvdbId.trim()) requiredParams.push("tvdbid");
    if (params.season.trim()) requiredParams.push("season");
    if (params.ep.trim()) requiredParams.push("ep");
  }
  if (params.searchType === "music") {
    if ((params.artist ?? "").trim()) requiredParams.push("artist");
    if ((params.album ?? "").trim()) requiredParams.push("album");
  }
  if (params.searchType === "book") {
    if ((params.author ?? "").trim()) requiredParams.push("author");
    if ((params.title ?? "").trim()) requiredParams.push("title");
  }
  if (params.searchType !== "tvsearch" && params.year.trim()) {
    requiredParams.push("year");
  }

  let totalWithCapabilities = 0;
  const capableIds: string[] = [];

  for (const indexer of indexers) {
    const caps = indexer.search_capabilities;
    if (caps == null) {
      capableIds.push(indexer.id);
      continue;
    }
    if (typeof caps === "object" && Object.keys(caps).length > 0) {
      totalWithCapabilities += 1;
    }
    const modeParams = getNormalizedParams(caps, modeKey);
    if (modeParams.size === 0) continue;
    if (
      requiredParams.length === 0 ||
      requiredParams.every((req) => modeParams.has(req))
    ) {
      capableIds.push(indexer.id);
    }
  }

  const modeLabel =
    params.searchType === "movie"
      ? "Movie"
      : params.searchType === "tvsearch"
        ? "TV"
        : params.searchType === "music"
          ? "Music"
          : "Book";
  const requirementLabel =
    requiredParams.length > 0
      ? `${modeLabel} (${requiredParams.join(", ")})`
      : modeLabel;

  return { capableIds, totalWithCapabilities, requirementLabel };
}

export function isSelectionMatchingCapable(
  selectionState: IndexerSelectionState | undefined,
  capableIds: readonly string[]
): boolean {
  if (
    !selectionState ||
    selectionState.searchMode !== "selected" ||
    capableIds.length === 0
  ) {
    return false;
  }
  if (selectionState.selectedIndexers.length !== capableIds.length) {
    return false;
  }
  const selectedSet = new Set(selectionState.selectedIndexers);
  return capableIds.every((id) => selectedSet.has(id));
}
