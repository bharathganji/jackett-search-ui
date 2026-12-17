import { useCallback, useMemo } from "react";

import {
  DEFAULT_FACET_FILTERS,
  MAX_TORZNAB_CATEGORIES,
  type SizePreset,
  type StructuredFacetFilters,
} from "@/types/search";

import { useLocalStorage } from "./usePersistentState";
import {
  DEFAULT_SORT_DIR,
  DEFAULT_SORT_FIELD,
  type SortDirection,
  type SortField,
  type UrlSearchState,
} from "./useUrlSearchState";

export const SAVED_SEARCHES_STORAGE_KEY = "jackett-saved-searches";
export const MAX_SAVED_SEARCHES = 50;

export interface SavedSearchRecipe {
  id: string;
  name: string;
  state: UrlSearchState;
  createdAt: number;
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

function sanitizeFacets(raw: unknown): StructuredFacetFilters {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_FACET_FILTERS };
  const record = raw as Record<string, unknown>;
  const asStrings = (v: unknown): string[] =>
    Array.isArray(v)
      ? Array.from(
          new Set(
            v.filter(
              (item): item is string =>
                typeof item === "string" && item.trim().length > 0
            )
          )
        )
      : [];

  return {
    hideDead: record.hideDead === true,
    minSeeders:
      typeof record.minSeeders === "number" &&
      Number.isFinite(record.minSeeders) &&
      record.minSeeders > 0
        ? Math.floor(record.minSeeders)
        : null,
    sizePreset:
      typeof record.sizePreset === "string" &&
      VALID_SIZE_PRESETS.has(record.sizePreset as SizePreset)
        ? (record.sizePreset as SizePreset)
        : null,
    qualities: asStrings(record.qualities),
    codecs: asStrings(record.codecs),
    sources: asStrings(record.sources),
    hdr: asStrings(record.hdr),
    year:
      typeof record.year === "number" &&
      Number.isInteger(record.year) &&
      record.year >= 1900 &&
      record.year <= 2099
        ? record.year
        : null,
    freeleechOnly: record.freeleechOnly === true,
  };
}

function normalizeRecipe(raw: unknown): SavedSearchRecipe | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  if (
    typeof record.id !== "string" ||
    !record.id.trim() ||
    typeof record.name !== "string" ||
    !record.name.trim() ||
    !record.state ||
    typeof record.state !== "object"
  ) {
    return null;
  }

  const s = record.state as Record<string, unknown>;
  const q = typeof s.q === "string" ? s.q.trim() : "";
  if (!q) return null;

  const asStringList = (v: unknown): string[] =>
    Array.isArray(v)
      ? Array.from(
          new Set(
            v
              .filter(
                (item): item is string =>
                  typeof item === "string" && item.trim().length > 0
              )
              .map((item) => item.trim())
          )
        )
      : [];

  const categories = Array.isArray(s.categories)
    ? Array.from(
        new Set(
          s.categories.filter(
            (n): n is number =>
              typeof n === "number" && Number.isInteger(n) && n > 0
          )
        )
      ).slice(0, MAX_TORZNAB_CATEGORIES)
    : [];

  const sort: SortField =
    typeof s.sort === "string" && VALID_SORT_FIELDS.has(s.sort as SortField)
      ? (s.sort as SortField)
      : DEFAULT_SORT_FIELD;

  const dir: SortDirection =
    s.dir === "asc" || s.dir === "desc" ? s.dir : DEFAULT_SORT_DIR;

  return {
    id: record.id.trim(),
    name: record.name.trim(),
    state: {
      q,
      indexers: asStringList(s.indexers),
      categories,
      fi: asStringList(s.fi),
      f: typeof s.f === "string" ? s.f : "",
      sort,
      dir,
      facets: sanitizeFacets(s.facets),
    },
    createdAt:
      typeof record.createdAt === "number" && Number.isFinite(record.createdAt)
        ? record.createdAt
        : Date.now(),
  };
}

function generateId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `search-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useSavedSearches() {
  const [rawSaved, setRawSaved] = useLocalStorage<SavedSearchRecipe[]>(
    SAVED_SEARCHES_STORAGE_KEY,
    []
  );

  const savedSearches = useMemo<SavedSearchRecipe[]>(() => {
    if (!Array.isArray(rawSaved)) return [];
    const seen = new Set<string>();
    const valid: SavedSearchRecipe[] = [];
    for (const item of rawSaved) {
      const normalized = normalizeRecipe(item);
      if (!normalized || seen.has(normalized.id)) continue;
      seen.add(normalized.id);
      valid.push(normalized);
      if (valid.length >= MAX_SAVED_SEARCHES) break;
    }
    return valid;
  }, [rawSaved]);

  const saveSearch = useCallback(
    (name: string, state: UrlSearchState): SavedSearchRecipe | null => {
      const trimmedName = name.trim();
      const trimmedQ = state.q.trim();
      if (!trimmedName || !trimmedQ) return null;

      const recipe: SavedSearchRecipe = {
        id: generateId(),
        name: trimmedName,
        state: {
          ...state,
          q: trimmedQ,
          indexers: [...state.indexers],
          categories: [...state.categories].slice(0, MAX_TORZNAB_CATEGORIES),
          fi: [...state.fi],
          facets: {
            ...DEFAULT_FACET_FILTERS,
            ...state.facets,
            qualities: [...state.facets.qualities],
            codecs: [...state.facets.codecs],
            sources: [...(state.facets.sources ?? [])],
            hdr: [...(state.facets.hdr ?? [])],
          },
        },
        createdAt: Date.now(),
      };

      setRawSaved((prev) => {
        const current = Array.isArray(prev)
          ? prev
              .map(normalizeRecipe)
              .filter((r): r is SavedSearchRecipe => r !== null)
          : [];
        return [recipe, ...current].slice(0, MAX_SAVED_SEARCHES);
      });

      return recipe;
    },
    [setRawSaved]
  );

  const deleteSavedSearch = useCallback(
    (id: string) => {
      setRawSaved((prev) => {
        if (!Array.isArray(prev)) return [];
        return prev
          .map(normalizeRecipe)
          .filter((r): r is SavedSearchRecipe => r !== null && r.id !== id);
      });
    },
    [setRawSaved]
  );

  return {
    savedSearches,
    saveSearch,
    deleteSavedSearch,
  };
}
