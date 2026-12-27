import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import {
  DEFAULT_QUALITY_PRESET,
  isCustomQualityProfileId,
  isValidQualityPreset,
} from "@/lib/qualityPresets";
import { normalizeStructuredSearchParams } from "@/lib/structuredSearch";
import { MAX_TORZNAB_CATEGORIES } from "@/lib/torznabCategories";
import type { UrlSearchState } from "@/lib/urlSearchStateDefaults";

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
  autoCheck?: boolean | undefined;
}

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

export function normalizeLastSeenKeys(raw: unknown): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return Array.from(
    new Set(
      raw
        .filter((k): k is string => typeof k === "string")
        .map((k) => k.trim())
        .filter(Boolean)
    )
  ).slice(0, MAX_LAST_SEEN_KEYS);
}

export function normalizeLastCheckError(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const normalized = raw
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_LAST_CHECK_ERROR_LENGTH);
  return normalized || undefined;
}

export function cloneUrlSearchState(state: UrlSearchState): UrlSearchState {
  const structured = normalizeStructuredSearchParams(state.structured);
  return {
    ...state,
    q: state.q.trim(),
    ...(state.mode === "browse" ? { mode: "browse" as const } : {}),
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

/**
 * Fast structural cold-start guard for persisted saved-search arrays so the
 * full schema normalizer (`savedSearchNormalizer.ts`) stays out of the entry
 * bundle.
 */
export function sanitizeSavedSearchesLight(raw: unknown): SavedSearchRecipe[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const valid: SavedSearchRecipe[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Partial<SavedSearchRecipe>;
    if (
      typeof rec.id !== "string" ||
      !rec.id.trim() ||
      typeof rec.name !== "string" ||
      !rec.name.trim() ||
      !rec.state ||
      typeof rec.state !== "object"
    ) {
      continue;
    }
    const id = rec.id.trim();
    if (seen.has(id)) continue;
    seen.add(id);
    valid.push(rec as SavedSearchRecipe);
    if (valid.length >= MAX_SAVED_SEARCHES) break;
  }
  return valid;
}
