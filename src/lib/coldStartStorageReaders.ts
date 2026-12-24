import type { IndexerProfile } from "@/hooks/useIndexerProfiles";
import type { SavedSearchRecipe } from "@/lib/savedSearchCore";

const SAVED_SEARCHES_KEY = "jackett-saved-searches";
const INDEXER_PROFILES_KEY = "jackett-indexer-profiles";
const MAX_SAVED_SEARCHES = 50;
const MAX_INDEXER_PROFILES = 25;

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

export function readColdStartSavedSearches(): SavedSearchRecipe[] {
  const items = readJsonArray(SAVED_SEARCHES_KEY);
  const seen = new Set<string>();
  const valid: SavedSearchRecipe[] = [];
  for (const item of items) {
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

export function readColdStartIndexerProfiles(): IndexerProfile[] {
  const items = readJsonArray(INDEXER_PROFILES_KEY);
  const seen = new Set<string>();
  const valid: IndexerProfile[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Partial<IndexerProfile>;
    if (
      typeof rec.id !== "string" ||
      !rec.id.trim() ||
      typeof rec.name !== "string" ||
      !rec.name.trim() ||
      !Array.isArray(rec.indexerIds) ||
      rec.indexerIds.length === 0
    ) {
      continue;
    }
    const id = rec.id.trim();
    if (seen.has(id)) continue;
    seen.add(id);
    valid.push(rec as IndexerProfile);
    if (valid.length >= MAX_INDEXER_PROFILES) break;
  }
  return valid;
}
