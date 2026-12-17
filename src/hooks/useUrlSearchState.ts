import { useCallback, useEffect, useRef } from "react";

import {
  DEFAULT_FACET_FILTERS,
  type JackettSearchResult,
  type SizePreset,
  type StructuredFacetFilters,
  VALID_TORZNAB_CATEGORY_IDS,
} from "@/types/search";

export type SortField = keyof JackettSearchResult;
export type SortDirection = "asc" | "desc";

export interface UrlSearchState {
  q: string;
  indexers: string[];
  categories: number[];
  fi: string[];
  f: string;
  sort: SortField;
  dir: SortDirection;
  facets: StructuredFacetFilters;
}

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
]);

const VALID_SIZE_PRESETS = new Set<SizePreset>(["lt2", "2to10", "gt10"]);
const VALID_QUALITIES = new Set(["2160p", "1080p", "720p"]);
const VALID_CODECS = new Set(["HEVC", "x264", "REMUX"]);

export const DEFAULT_SORT_FIELD: SortField = "Seeders";
export const DEFAULT_SORT_DIR: SortDirection = "desc";

function splitCsv(raw: string | null): string[] {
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

export function parseUrlSearchState(search: string): UrlSearchState {
  const params = new URLSearchParams(search);

  const q = (params.get("q") ?? "").trim();
  const indexers = splitCsv(params.get("indexers"));
  const fi = splitCsv(params.get("fi"));
  const f = params.get("f") ?? "";

  const categories = splitCsv(params.get("cat"))
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && VALID_TORZNAB_CATEGORY_IDS.has(n));

  const rawSort = params.get("sort") as SortField | null;
  const sort: SortField =
    rawSort && VALID_SORT_FIELDS.has(rawSort) ? rawSort : DEFAULT_SORT_FIELD;

  const rawDir = params.get("dir");
  const dir: SortDirection =
    rawDir === "asc" || rawDir === "desc" ? rawDir : DEFAULT_SORT_DIR;

  const hideDead = params.get("dead") === "1";

  const rawMinSeeds = params.get("minSeeds");
  const parsedMinSeeds = rawMinSeeds ? Number(rawMinSeeds) : NaN;
  const minSeeders =
    Number.isFinite(parsedMinSeeds) && parsedMinSeeds > 0
      ? Math.floor(parsedMinSeeds)
      : null;

  const rawSize = params.get("size") as SizePreset | null;
  const sizePreset: SizePreset | null =
    rawSize && VALID_SIZE_PRESETS.has(rawSize) ? rawSize : null;

  const qualities = splitCsv(params.get("qtags")).filter((qTag) =>
    VALID_QUALITIES.has(qTag)
  );
  const codecs = splitCsv(params.get("codecs")).filter((codec) =>
    VALID_CODECS.has(codec)
  );

  const rawYear = params.get("year");
  const parsedYear = rawYear ? Number(rawYear) : NaN;
  const year =
    Number.isInteger(parsedYear) && parsedYear >= 1900 && parsedYear <= 2099
      ? parsedYear
      : null;

  const freeleechOnly = params.get("fl") === "1";

  return {
    q,
    indexers,
    categories,
    fi,
    f,
    sort,
    dir,
    facets: {
      ...DEFAULT_FACET_FILTERS,
      hideDead,
      minSeeders,
      sizePreset,
      qualities,
      codecs,
      year,
      freeleechOnly,
    },
  };
}

export function serializeUrlSearchState(state: UrlSearchState): string {
  const params = new URLSearchParams();

  const trimmedQ = state.q.trim();
  if (trimmedQ) {
    params.set("q", trimmedQ);
  }

  if (state.indexers.length > 0) {
    params.set("indexers", state.indexers.join(","));
  }

  if (state.categories.length > 0) {
    params.set("cat", state.categories.join(","));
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

  if (state.facets.hideDead) {
    params.set("dead", "1");
  }
  if (state.facets.minSeeders !== null && state.facets.minSeeders > 0) {
    params.set("minSeeds", String(state.facets.minSeeders));
  }
  if (state.facets.sizePreset) {
    params.set("size", state.facets.sizePreset);
  }
  if (state.facets.qualities.length > 0) {
    params.set("qtags", state.facets.qualities.join(","));
  }
  if (state.facets.codecs.length > 0) {
    params.set("codecs", state.facets.codecs.join(","));
  }
  if (state.facets.year !== null) {
    params.set("year", String(state.facets.year));
  }
  if (state.facets.freeleechOnly) {
    params.set("fl", "1");
  }

  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

interface UseUrlSearchStateOptions {
  onPopState: (state: UrlSearchState) => void;
}

export function useUrlSearchState({ onPopState }: UseUrlSearchStateOptions) {
  const onPopStateRef = useRef(onPopState);
  onPopStateRef.current = onPopState;

  const replaceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

      const apply = () => {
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
