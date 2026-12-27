import type { SortDirection, SortField } from "@/hooks/useUrlSearchState";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import {
  DEFAULT_QUALITY_PRESET,
  isCustomQualityProfileId,
  isValidQualityPreset,
} from "@/lib/qualityPresets";
import {
  MAX_LAST_CHECK_ERROR_LENGTH,
  MAX_LAST_SEEN_KEYS,
  MAX_SAVED_SEARCHES,
  type SavedSearchCheckStatus,
  type SavedSearchRecipe,
  normalizeCollection,
  normalizeLastCheckError,
  normalizeLastSeenKeys,
  normalizeTags,
} from "@/lib/savedSearchCore";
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

export {
  MAX_LAST_CHECK_ERROR_LENGTH,
  MAX_LAST_SEEN_KEYS,
  MAX_SAVED_SEARCHES,
  normalizeCollection,
  normalizeLastCheckError,
  normalizeLastSeenKeys,
  normalizeTags,
  type SavedSearchCheckStatus,
  type SavedSearchRecipe,
};

const DEFAULT_SORT_FIELD: SortField = "Seeders";
const DEFAULT_SORT_DIR: SortDirection = "desc";

export function normalizeLastRunAt(raw: unknown): number | undefined {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) {
    return undefined;
  }
  return Math.floor(raw);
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
    musicFormats: asStrings(record.musicFormats),
    musicMedia: asStrings(record.musicMedia),
    bookFormats: asStrings(record.bookFormats),
    genres: asStrings(record.genres).map((g) => g.slice(0, 40)),
    tags: asStrings(record.tags).map((t) => t.slice(0, 40)),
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
    ...(record.autoCheck === false ? { autoCheck: false } : {}),
  };
}
