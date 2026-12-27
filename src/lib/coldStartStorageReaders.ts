import type { IndexerProfile } from "@/hooks/useIndexerProfiles";
import type { SavedSearchRecipe } from "@/lib/savedSearchCore";

const SAVED_SEARCHES_KEY = "jackett-saved-searches";
const INDEXER_PROFILES_KEY = "jackett-indexer-profiles";
const MAX_SAVED_SEARCHES = 50;
const MAX_INDEXER_PROFILES = 25;

export function readColdStartWatchlistAutoCheckEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(
      "jackett-watchlist-auto-check-interval"
    );
    return raw !== null && /^(?:"15m"|"30m"|"1h"|"4h")$/.test(raw.trim());
  } catch {
    return false;
  }
}

function readJsonArray(key: string): unknown[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readColdStartList<T extends { id?: unknown; name?: unknown }>(
  key: string,
  max: number,
  isValid: (rec: Partial<T>) => boolean
): T[] {
  const seen = new Set<string>();
  const valid: T[] = [];
  for (const item of readJsonArray(key)) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Partial<T>;
    if (
      typeof rec.id !== "string" ||
      !rec.id.trim() ||
      typeof rec.name !== "string" ||
      !rec.name.trim() ||
      !isValid(rec)
    ) {
      continue;
    }
    const id = rec.id.trim();
    if (seen.has(id)) continue;
    seen.add(id);
    valid.push(rec as T);
    if (valid.length >= max) break;
  }
  return valid;
}

export function readColdStartSavedSearches(): SavedSearchRecipe[] {
  return readColdStartList<SavedSearchRecipe>(
    SAVED_SEARCHES_KEY,
    MAX_SAVED_SEARCHES,
    (rec) => Boolean(rec.state && typeof rec.state === "object")
  );
}

export function readColdStartIndexerProfiles(): IndexerProfile[] {
  return readColdStartList<IndexerProfile>(
    INDEXER_PROFILES_KEY,
    MAX_INDEXER_PROFILES,
    (rec) => Array.isArray(rec.indexerIds) && rec.indexerIds.length > 0
  );
}
