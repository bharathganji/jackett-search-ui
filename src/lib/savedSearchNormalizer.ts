import type {
  SortDirection,
  SortField,
  UrlSearchState,
} from "@/hooks/useUrlSearchState";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import {
  DEFAULT_QUALITY_PRESET,
  isCustomQualityProfileId,
  isValidQualityPreset,
} from "@/lib/qualityPresets";
import {
  hasStructuredMediaId,
  normalizeStructuredSearchParams,
} from "@/lib/structuredSearch";
import { MAX_TORZNAB_CATEGORIES } from "@/lib/torznabCategories";
import type {
  PublishAgePreset,
  QualityPresetId,
  SizePreset,
  StructuredFacetFilters,
  TrackerTypeFilter,
  TvPackMode,
} from "@/types/search";

export const MAX_SAVED_SEARCHES = 50;
export const MAX_LAST_SEEN_KEYS = 200;
export const MAX_LAST_CHECK_ERROR_LENGTH = 200;

export type SavedSearchCheckStatus = "ok" | "error";

export interface SavedSearchRecipe {
  id: string;
  name: string;
  state: UrlSearchState;
  createdAt: number;
  collection?: string | undefined;
  tags?: string[] | undefined;
  lastRunAt?: number | undefined;
  lastSeenKeys?: string[] | undefined;
  lastUnseenCount?: number | undefined;
  lastCheckStatus?: SavedSearchCheckStatus | undefined;
  lastCheckError?: string | undefined;
}

const DEFAULT_SORT_FIELD: SortField = "Seeders";
const DEFAULT_SORT_DIR: SortDirection = "desc";

export function normalizeCollection(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim().slice(0, 40);
  return trimmed || undefined;
}

export function normalizeTags(raw: unknown): string[] | undefined {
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

export function normalizeLastRunAt(raw: unknown): number | undefined {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) {
    return undefined;
  }
  return Math.floor(raw);
}

export function normalizeLastSeenKeys(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const deduped = Array.from(
    new Set(
      raw
        .filter((k): k is string => typeof k === "string")
        .map((k) => k.trim())
        .filter(Boolean)
    )
  ).slice(0, MAX_LAST_SEEN_KEYS);
  return deduped;
}

function normalizeLastUnseenCount(raw: unknown): number | undefined {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) {
    return undefined;
  }
  return Math.floor(raw);
}

function normalizeLastCheckStatus(
  raw: unknown
): SavedSearchCheckStatus | undefined {
  if (raw === "ok" || raw === "error") return raw;
  return undefined;
}

export function normalizeLastCheckError(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const normalized = raw
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_LAST_CHECK_ERROR_LENGTH);
  return normalized || undefined;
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

export function sanitizeFacets(raw: unknown): StructuredFacetFilters {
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

export function cloneUrlSearchState(state: UrlSearchState): UrlSearchState {
  const trimmedQ = state.q.trim();
  const structured = normalizeStructuredSearchParams(state.structured);
  return {
    ...state,
    q: trimmedQ,
    indexers: [...state.indexers],
    categories: [...state.categories].slice(0, MAX_TORZNAB_CATEGORIES),
    fi: [...state.fi],
    qualityPreset:
      state.qualityPreset &&
      (isValidQualityPreset(state.qualityPreset) ||
        isCustomQualityProfileId(state.qualityPreset))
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
  if (!q && !hasStructuredMediaId(structured) && s.mode !== "browse") {
    return null;
  }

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
    typeof s.qualityPreset === "string" &&
    (isValidQualityPreset(s.qualityPreset) ||
      isCustomQualityProfileId(s.qualityPreset))
      ? s.qualityPreset
      : DEFAULT_QUALITY_PRESET;

  const collection = normalizeCollection(record.collection);
  const tags = normalizeTags(record.tags);
  const lastRunAt = normalizeLastRunAt(record.lastRunAt);
  const lastSeenKeys = normalizeLastSeenKeys(record.lastSeenKeys);
  const lastUnseenCount = normalizeLastUnseenCount(record.lastUnseenCount);
  const lastCheckStatus = normalizeLastCheckStatus(record.lastCheckStatus);
  const lastCheckError = normalizeLastCheckError(record.lastCheckError);
  const mode = s.mode === "browse" ? ("browse" as const) : undefined;

  return {
    id: record.id.trim(),
    name: record.name.trim(),
    state: {
      q,
      ...(mode ? { mode } : {}),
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
    ...(lastRunAt !== undefined ? { lastRunAt } : {}),
    ...(lastSeenKeys !== undefined ? { lastSeenKeys } : {}),
    ...(lastUnseenCount !== undefined ? { lastUnseenCount } : {}),
    ...(lastCheckStatus !== undefined ? { lastCheckStatus } : {}),
    ...(lastCheckError !== undefined ? { lastCheckError } : {}),
  };
}
