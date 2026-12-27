import { useCallback, useEffect, useRef } from "react";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import {
  DEFAULT_QUALITY_PRESET,
  isCustomQualityProfileId,
  isValidQualityPreset,
} from "@/lib/qualityPresets";
import { normalizeStructuredSearchParams } from "@/lib/structuredSearch";
import { MAX_TORZNAB_CATEGORIES } from "@/lib/torznabCategories";
import {
  DEFAULT_SORT_DIR,
  DEFAULT_SORT_FIELD,
  type SortDirection,
  type SortField,
  type UrlSearchState,
  parseCategoryIdsParam,
  splitCsvParam,
  stripUrlQueryParams,
} from "@/lib/urlSearchStateDefaults";
import type {
  PublishAgePreset,
  QualityPresetId,
  SearchMode,
  SizePreset,
  StructuredSearchParams,
  TrackerTypeFilter,
  TvPackMode,
} from "@/types/search";

export {
  DEFAULT_SORT_DIR,
  DEFAULT_SORT_FIELD,
  type SortDirection,
  type SortField,
  type UrlSearchState,
  stripUrlQueryParams,
};

const VALID_SORT_FIELDS = new Set<SortField>([
  "Title",
  "Seeders",
  "Leechers",
  "Size",
  "IndexerId",
  "Relevance",
  "Year",
  "PublishDate",
  "Grabs",
  "BestMatch",
]);

const VALID_SIZE_PRESETS = new Set<SizePreset>(["lt2", "2to10", "gt10"]);
const VALID_QUALITIES = new Set(["2160p", "1080p", "720p", "480p"]);
const VALID_CODECS = new Set(["HEVC", "x264", "AV1", "REMUX"]);
const VALID_SOURCES = new Set([
  "BluRay",
  "WEB-DL",
  "WEBRip",
  "HDTV",
  "DVDRip",
  "CAM",
]);
const VALID_HDR = new Set(["DV", "HDR10+", "HDR"]);
const VALID_TV_PACK_MODES = new Set<TvPackMode>(["pack", "episode"]);
const VALID_AUDIO = new Set([
  "Atmos",
  "TrueHD",
  "DTS-HD MA",
  "DTS",
  "DDP",
  "DD5.1",
  "FLAC",
  "AAC",
]);
const VALID_PUBLISH_AGES = new Set<PublishAgePreset>([
  "24h",
  "7d",
  "30d",
  "1y",
]);
const VALID_TRACKER_TYPES = new Set<TrackerTypeFilter>(["public", "private"]);

export function parseUrlSearchState(search: string): UrlSearchState {
  const params = new URLSearchParams(search);

  const q = (params.get("q") ?? "").trim();
  const rawMode = params.get("mode");
  const mode: SearchMode | undefined =
    rawMode === "browse" ? "browse" : undefined;
  const indexers = splitCsvParam(params.get("indexers"));
  const fi = splitCsvParam(params.get("fi"));
  const f = params.get("f") ?? "";

  const categories = parseCategoryIdsParam(params.get("cat"));

  const rawSort = params.get("sort") as SortField | null;
  const defaultSortForMode: SortField =
    mode === "browse" ? "PublishDate" : DEFAULT_SORT_FIELD;
  const sort: SortField =
    rawSort && VALID_SORT_FIELDS.has(rawSort) ? rawSort : defaultSortForMode;

  const rawDir = params.get("dir");
  const dir: SortDirection =
    rawDir === "asc" || rawDir === "desc" ? rawDir : DEFAULT_SORT_DIR;

  const rawPreset = params.get("qp");
  const qualityPreset: QualityPresetId =
    isValidQualityPreset(rawPreset) || isCustomQualityProfileId(rawPreset)
      ? rawPreset
      : DEFAULT_QUALITY_PRESET;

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

  const hideDead = params.get("dead") === "1";
  const hideInClient = params.get("hideClient") === "1";

  const rawMinGB = params.get("minGB");
  const parsedMinGB =
    rawMinGB !== null && rawMinGB !== "" ? Number(rawMinGB) : NaN;
  const rawMaxGB = params.get("maxGB");
  const parsedMaxGB =
    rawMaxGB !== null && rawMaxGB !== "" ? Number(rawMaxGB) : NaN;
  let minGB: number | null =
    Number.isFinite(parsedMinGB) && parsedMinGB >= 0 ? parsedMinGB : null;
  let maxGB: number | null =
    Number.isFinite(parsedMaxGB) && parsedMaxGB >= 0 ? parsedMaxGB : null;
  if (minGB !== null && maxGB !== null && minGB > maxGB) {
    minGB = null;
    maxGB = null;
  }

  const rawMinSeeds = params.get("minSeeds");
  const parsedMinSeeds = rawMinSeeds ? Number(rawMinSeeds) : NaN;
  const minSeeders =
    Number.isFinite(parsedMinSeeds) && parsedMinSeeds > 0
      ? Math.floor(parsedMinSeeds)
      : null;

  const rawSize = params.get("size") as SizePreset | null;
  const sizePreset: SizePreset | null =
    rawSize && VALID_SIZE_PRESETS.has(rawSize) ? rawSize : null;

  const qualities = splitCsvParam(params.get("qtags")).filter((qTag) =>
    VALID_QUALITIES.has(qTag)
  );
  const codecs = splitCsvParam(params.get("codecs")).filter((codec) =>
    VALID_CODECS.has(codec)
  );
  const sources = splitCsvParam(params.get("src")).filter((src) =>
    VALID_SOURCES.has(src)
  );
  const hdr = splitCsvParam(params.get("hdr")).filter((h) => VALID_HDR.has(h));

  const rawYear = params.get("year");
  const parsedYear = rawYear ? Number(rawYear) : NaN;
  const year =
    Number.isInteger(parsedYear) && parsedYear >= 1900 && parsedYear <= 2099
      ? parsedYear
      : null;

  const freeleechOnly = params.get("fl") === "1";

  const seasons = Array.from(
    new Set(
      splitCsvParam(params.get("seasons"))
        .map((v) => Number(v))
        .filter((n) => Number.isInteger(n) && n >= 0 && n <= 99)
    )
  ).sort((a, b) => a - b);

  const rawTvMode = params.get("tv") as TvPackMode | null;
  const tvMode: TvPackMode | null =
    rawTvMode && VALID_TV_PACK_MODES.has(rawTvMode) ? rawTvMode : null;

  const audio = splitCsvParam(params.get("audio")).filter((a) =>
    VALID_AUDIO.has(a)
  );

  const splitMax = (key: string, max: number) =>
    splitCsvParam(params.get(key)).map((v) => v.slice(0, max));
  const releaseGroups = splitMax("grp", 40);
  const musicFormats = splitMax("mfmt", 24);
  const musicMedia = splitMax("mmed", 24);
  const bookFormats = splitMax("bfmt", 24);
  const genres = splitMax("fg", 40);
  const tags = splitMax("ft", 40);

  const rawAge = params.get("age") as PublishAgePreset | null;
  const publishAge: PublishAgePreset | null =
    rawAge && VALID_PUBLISH_AGES.has(rawAge) ? rawAge : null;

  const rawTracker = params.get("tracker") as TrackerTypeFilter | null;
  const trackerType: TrackerTypeFilter | null =
    rawTracker && VALID_TRACKER_TYPES.has(rawTracker) ? rawTracker : null;

  return {
    q,
    ...(mode ? { mode } : {}),
    indexers,
    categories,
    fi,
    f,
    sort,
    dir,
    qualityPreset,
    structured,
    facets: {
      ...DEFAULT_FACET_FILTERS,
      hideDead,
      hideInClient,
      minSeeders,
      sizePreset,
      minGB,
      maxGB,
      qualities,
      codecs,
      sources,
      hdr,
      year,
      freeleechOnly,
      seasons,
      tvMode,
      audio,
      releaseGroups,
      musicFormats,
      musicMedia,
      bookFormats,
      genres,
      tags,
      publishAge,
      trackerType,
    },
  };
}

export function serializeUrlSearchState(state: UrlSearchState): string {
  const params = new URLSearchParams();

  const trimmedQ = state.q.trim();
  if (trimmedQ) {
    params.set("q", trimmedQ);
  }
  if (state.mode === "browse") {
    params.set("mode", "browse");
  }

  const structured = normalizeStructuredSearchParams(state.structured);
  if (structured.searchType !== "search") {
    params.set("type", structured.searchType);
  }
  if (structured.imdbId) {
    params.set("imdb", structured.imdbId);
  }
  if (structured.tmdbId) {
    params.set("tmdb", structured.tmdbId);
  }
  if (structured.tvdbId) {
    params.set("tvdb", structured.tvdbId);
  }
  if (structured.season) {
    params.set("season", structured.season);
  }
  if (structured.ep) {
    params.set("ep", structured.ep);
  }
  if (structured.year) {
    params.set("syear", structured.year);
  }
  if (structured.artist) params.set("artist", structured.artist);
  if (structured.album) params.set("album", structured.album);
  if (structured.author) params.set("author", structured.author);
  if (structured.title) params.set("stitle", structured.title);

  if (state.indexers.length > 0) {
    params.set("indexers", state.indexers.join(","));
  }

  if (state.categories.length > 0) {
    const validCategories = Array.from(
      new Set(state.categories.filter((n) => Number.isInteger(n) && n > 0))
    ).slice(0, MAX_TORZNAB_CATEGORIES);
    if (validCategories.length > 0) {
      params.set("cat", validCategories.join(","));
    }
  }

  if (state.fi.length > 0) {
    params.set("fi", state.fi.join(","));
  }

  if (state.f.trim()) {
    params.set("f", state.f.trim());
  }

  if (state.sort !== DEFAULT_SORT_FIELD) {
    params.set("sort", state.sort);
  }

  if (state.dir !== DEFAULT_SORT_DIR) {
    params.set("dir", state.dir);
  }

  if (
    state.qualityPreset &&
    isValidQualityPreset(state.qualityPreset) &&
    state.qualityPreset !== DEFAULT_QUALITY_PRESET
  ) {
    params.set("qp", state.qualityPreset);
  }

  if (state.facets.hideDead) {
    params.set("dead", "1");
  }
  if (state.facets.hideInClient) {
    params.set("hideClient", "1");
  }
  if (state.facets.minSeeders !== null && state.facets.minSeeders > 0) {
    params.set("minSeeds", String(state.facets.minSeeders));
  }
  if (state.facets.sizePreset) {
    params.set("size", state.facets.sizePreset);
  }
  const hasMinGB =
    state.facets.minGB !== null &&
    state.facets.minGB !== undefined &&
    Number.isFinite(state.facets.minGB) &&
    state.facets.minGB >= 0;
  const hasMaxGB =
    state.facets.maxGB !== null &&
    state.facets.maxGB !== undefined &&
    Number.isFinite(state.facets.maxGB) &&
    state.facets.maxGB >= 0;
  if (!(
    hasMinGB &&
    hasMaxGB &&
    (state.facets.minGB as number) > (state.facets.maxGB as number)
  )) {
    if (hasMinGB) params.set("minGB", String(state.facets.minGB));
    if (hasMaxGB) params.set("maxGB", String(state.facets.maxGB));
  }
  if (state.facets.qualities.length > 0) {
    params.set("qtags", state.facets.qualities.join(","));
  }
  if (state.facets.codecs.length > 0) {
    params.set("codecs", state.facets.codecs.join(","));
  }
  if (state.facets.sources && state.facets.sources.length > 0) {
    params.set("src", state.facets.sources.join(","));
  }
  if (state.facets.hdr && state.facets.hdr.length > 0) {
    params.set("hdr", state.facets.hdr.join(","));
  }
  if (state.facets.year !== null) {
    params.set("year", String(state.facets.year));
  }
  if (state.facets.freeleechOnly) {
    params.set("fl", "1");
  }
  if (state.facets.seasons && state.facets.seasons.length > 0) {
    params.set("seasons", state.facets.seasons.join(","));
  }
  if (state.facets.tvMode) {
    params.set("tv", state.facets.tvMode);
  }
  if (state.facets.audio && state.facets.audio.length > 0) {
    params.set("audio", state.facets.audio.join(","));
  }
  for (const [key, list] of [
    ["grp", state.facets.releaseGroups],
    ["mfmt", state.facets.musicFormats],
    ["mmed", state.facets.musicMedia],
    ["bfmt", state.facets.bookFormats],
    ["fg", state.facets.genres],
    ["ft", state.facets.tags],
  ] as const) {
    if (list?.length) params.set(key, list.join(","));
  }
  if (state.facets.publishAge) {
    params.set("age", state.facets.publishAge);
  }
  if (state.facets.trackerType) {
    params.set("tracker", state.facets.trackerType);
  }

  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

interface UseUrlSearchStateOptions {
  onPopState: (state: UrlSearchState) => void;
  suppressWrites?: boolean | undefined;
}

export function useUrlSearchState({
  onPopState,
  suppressWrites = false,
}: UseUrlSearchStateOptions) {
  const onPopStateRef = useRef(onPopState);
  onPopStateRef.current = onPopState;

  const suppressWritesRef = useRef(suppressWrites);
  suppressWritesRef.current = suppressWrites;

  const replaceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (suppressWrites && replaceTimerRef.current) {
      clearTimeout(replaceTimerRef.current);
      replaceTimerRef.current = null;
    }
  }, [suppressWrites]);

  const readCurrentUrlState = useCallback((): UrlSearchState => {
    if (typeof window === "undefined") {
      return parseUrlSearchState("");
    }
    return parseUrlSearchState(window.location.search);
  }, []);

  const writeUrlState = useCallback(
    (
      state: UrlSearchState,
      mode: "push" | "replace",
      debounceMs: number = 0
    ) => {
      if (typeof window === "undefined") return;

      if (replaceTimerRef.current) {
        clearTimeout(replaceTimerRef.current);
        replaceTimerRef.current = null;
      }

      if (suppressWritesRef.current) return;

      const apply = () => {
        if (suppressWritesRef.current) return;
        const nextSearch = serializeUrlSearchState(state);
        const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`;
        const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;

        if (nextUrl === currentUrl) return;

        if (mode === "push") {
          window.history.pushState(null, "", nextUrl);
        } else {
          window.history.replaceState(null, "", nextUrl);
        }
      };

      if (debounceMs > 0 && mode === "replace") {
        replaceTimerRef.current = setTimeout(() => {
          replaceTimerRef.current = null;
          apply();
        }, debounceMs);
      } else {
        apply();
      }
    },
    []
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    const handlePopState = () => {
      if (replaceTimerRef.current) {
        clearTimeout(replaceTimerRef.current);
        replaceTimerRef.current = null;
      }
      onPopStateRef.current(parseUrlSearchState(window.location.search));
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      if (replaceTimerRef.current) {
        clearTimeout(replaceTimerRef.current);
        replaceTimerRef.current = null;
      }
    };
  }, []);

  return {
    readCurrentUrlState,
    writeUrlState,
  };
}
