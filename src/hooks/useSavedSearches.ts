import { useCallback, useMemo } from "react";

import {
  DEFAULT_FACET_FILTERS,
  DEFAULT_QUALITY_PRESET,
  MAX_TORZNAB_CATEGORIES,
  type PublishAgePreset,
  type QualityPresetId,
  type SizePreset,
  type StructuredFacetFilters,
  type TrackerTypeFilter,
  type TvPackMode,
  hasStructuredMediaId,
  normalizeStructuredSearchParams,
} from "@/types/search";

import { isValidQualityPreset } from "../lib/qualityProfiles";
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
  collection?: string | undefined;
  tags?: string[] | undefined;
}

function normalizeCollection(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim().slice(0, 40);
  return trimmed || undefined;
}

function normalizeTags(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const deduped = Array.from(
    new Set(
      raw
        .filter((t): t is string => typeof t === "string")
        .map((t) => t.trim().slice(0, 24))
        .filter(Boolean)
    )
  ).slice(0, 10);
  return deduped.length > 0 ? deduped : undefined;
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
  "BestMatch",
]);

const VALID_SIZE_PRESETS = new Set<SizePreset>(["lt2", "2to10", "gt10"]);
const VALID_TV_PACK_MODES = new Set<TvPackMode>(["pack", "episode"]);
const VALID_PUBLISH_AGES = new Set<PublishAgePreset>([
  "24h",
  "7d",
  "30d",
  "1y",
]);
const VALID_TRACKER_TYPES = new Set<TrackerTypeFilter>(["public", "private"]);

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

  const rawSeasons = Array.isArray(record.seasons)
    ? record.seasons
    : Array.isArray(record.tvSeasons)
      ? record.tvSeasons
      : [];
  const seasons = Array.from(
    new Set(
      rawSeasons.filter(
        (n): n is number =>
          typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= 99
      )
    )
  ).sort((a, b) => a - b);

  const rawTvMode = record.tvMode ?? record.tvPackMode;
  const tvMode: TvPackMode | null =
    typeof rawTvMode === "string" &&
    VALID_TV_PACK_MODES.has(rawTvMode as TvPackMode)
      ? (rawTvMode as TvPackMode)
      : null;

  const releaseGroups = Array.isArray(record.releaseGroups)
    ? asStrings(record.releaseGroups).map((g) => g.slice(0, 40))
    : typeof record.releaseGroup === "string" && record.releaseGroup.trim()
      ? [record.releaseGroup.trim().slice(0, 40)]
      : [];

  let minGB =
    typeof record.minGB === "number" &&
    Number.isFinite(record.minGB) &&
    record.minGB >= 0
      ? record.minGB
      : null;
  let maxGB =
    typeof record.maxGB === "number" &&
    Number.isFinite(record.maxGB) &&
    record.maxGB >= 0
      ? record.maxGB
      : null;
  if (minGB !== null && maxGB !== null && minGB > maxGB) {
    minGB = null;
    maxGB = null;
  }

  return {
    hideDead: record.hideDead === true,
    hideInClient: record.hideInClient === true,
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
    minGB,
    maxGB,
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
    seasons,
    tvMode,
    audio: asStrings(record.audio),
    releaseGroups,
    publishAge:
      typeof record.publishAge === "string" &&
      VALID_PUBLISH_AGES.has(record.publishAge as PublishAgePreset)
        ? (record.publishAge as PublishAgePreset)
        : null,
    trackerType:
      typeof record.trackerType === "string" &&
      VALID_TRACKER_TYPES.has(record.trackerType as TrackerTypeFilter)
        ? (record.trackerType as TrackerTypeFilter)
        : null,
  };
}

export function normalizeSavedSearchRecipe(
  raw: unknown
): SavedSearchRecipe | null {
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
  const structured = normalizeStructuredSearchParams(
    s.structured && typeof s.structured === "object"
      ? (s.structured as Record<string, unknown>)
      : undefined
  );
  if (!q && !hasStructuredMediaId(structured)) return null;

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

  const qualityPreset: QualityPresetId =
    typeof s.qualityPreset === "string" && isValidQualityPreset(s.qualityPreset)
      ? s.qualityPreset
      : DEFAULT_QUALITY_PRESET;

  const collection = normalizeCollection(record.collection);
  const tags = normalizeTags(record.tags);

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
      qualityPreset,
      structured,
      facets: sanitizeFacets(s.facets),
    },
    createdAt:
      typeof record.createdAt === "number" && Number.isFinite(record.createdAt)
        ? record.createdAt
        : Date.now(),
    ...(collection ? { collection } : {}),
    ...(tags ? { tags } : {}),
  };
}

const normalizeRecipe = normalizeSavedSearchRecipe;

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
    (
      name: string,
      state: UrlSearchState,
      meta?: { collection?: string | undefined; tags?: string[] | undefined }
    ): SavedSearchRecipe | null => {
      const trimmedName = name.trim();
      const trimmedQ = state.q.trim();
      const structured = normalizeStructuredSearchParams(state.structured);
      if (!trimmedName || (!trimmedQ && !hasStructuredMediaId(structured))) {
        return null;
      }

      const collection = normalizeCollection(meta?.collection);
      const tags = normalizeTags(meta?.tags);

      const recipe: SavedSearchRecipe = {
        id: generateId(),
        name: trimmedName,
        state: {
          ...state,
          q: trimmedQ,
          indexers: [...state.indexers],
          categories: [...state.categories].slice(0, MAX_TORZNAB_CATEGORIES),
          fi: [...state.fi],
          qualityPreset:
            state.qualityPreset && isValidQualityPreset(state.qualityPreset)
              ? state.qualityPreset
              : DEFAULT_QUALITY_PRESET,
          structured,
          facets: {
            ...DEFAULT_FACET_FILTERS,
            ...state.facets,
            qualities: [...state.facets.qualities],
            codecs: [...state.facets.codecs],
            sources: [...(state.facets.sources ?? [])],
            hdr: [...(state.facets.hdr ?? [])],
            seasons: [...(state.facets.seasons ?? [])],
            audio: [...(state.facets.audio ?? [])],
            releaseGroups: [...(state.facets.releaseGroups ?? [])],
          },
        },
        createdAt: Date.now(),
        ...(collection ? { collection } : {}),
        ...(tags ? { tags } : {}),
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

  const importSavedSearches = useCallback(
    (incoming: SavedSearchRecipe[], mode: "merge" | "replace"): number => {
      let importedCount = 0;
      setRawSaved((prev) => {
        const sanitizedIncoming = incoming
          .map(normalizeRecipe)
          .filter((r): r is SavedSearchRecipe => r !== null);
        if (mode === "replace") {
          const seen = new Set<string>();
          const next: SavedSearchRecipe[] = [];
          for (const item of sanitizedIncoming) {
            if (next.length >= MAX_SAVED_SEARCHES) break;
            if (seen.has(item.id)) continue;
            seen.add(item.id);
            next.push(item);
          }
          importedCount = next.length;
          return next;
        }
        const current = Array.isArray(prev)
          ? prev
              .map(normalizeRecipe)
              .filter((r): r is SavedSearchRecipe => r !== null)
          : [];
        const seen = new Set(current.map((r) => r.id));
        const merged = [...current];
        let added = 0;
        for (const item of sanitizedIncoming) {
          if (merged.length >= MAX_SAVED_SEARCHES) break;
          if (seen.has(item.id)) continue;
          seen.add(item.id);
          merged.push(item);
          added += 1;
        }
        importedCount = added;
        return merged.slice(0, MAX_SAVED_SEARCHES);
      });
      return importedCount;
    },
    [setRawSaved]
  );

  return {
    savedSearches,
    saveSearch,
    deleteSavedSearch,
    importSavedSearches,
  };
}
