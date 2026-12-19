import { useCallback, useMemo } from "react";

import {
  MAX_LAST_SEEN_KEYS,
  MAX_SAVED_SEARCHES,
  type SavedSearchRecipe,
  cloneUrlSearchState,
  normalizeCollection,
  normalizeLastSeenKeys,
  normalizeSavedSearchRecipe,
  normalizeTags,
} from "@/lib/savedSearchNormalizer";
import {
  hasStructuredMediaId,
  normalizeStructuredSearchParams,
} from "@/types/search";

import { useLocalStorage } from "./usePersistentState";
import type { UrlSearchState } from "./useUrlSearchState";

export const SAVED_SEARCHES_STORAGE_KEY = "jackett-saved-searches";
export {
  MAX_LAST_SEEN_KEYS,
  MAX_SAVED_SEARCHES,
  normalizeSavedSearchRecipe,
  type SavedSearchRecipe,
};

export interface SavedSearchMetaInput {
  collection?: string | undefined;
  tags?: string[] | undefined;
}

export interface UpdateSavedSearchPatch {
  name?: string | undefined;
  collection?: string | undefined;
  tags?: string[] | undefined;
  state?: UrlSearchState | undefined;
}

function sanitizeSavedSearchesList(raw: unknown): SavedSearchRecipe[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const valid: SavedSearchRecipe[] = [];
  for (const item of raw) {
    const normalized = normalizeSavedSearchRecipe(item);
    if (!normalized || seen.has(normalized.id)) continue;
    seen.add(normalized.id);
    valid.push(normalized);
    if (valid.length >= MAX_SAVED_SEARCHES) break;
  }
  return valid;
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
    [],
    { sanitize: sanitizeSavedSearchesList }
  );

  const savedSearches = useMemo<SavedSearchRecipe[]>(
    () => sanitizeSavedSearchesList(rawSaved),
    [rawSaved]
  );

  const saveSearch = useCallback(
    (
      name: string,
      state: UrlSearchState,
      meta?: SavedSearchMetaInput
    ): SavedSearchRecipe | null => {
      const trimmedName = name.trim();
      const trimmedQ = state.q.trim();
      const structured = normalizeStructuredSearchParams(state.structured);
      if (
        !trimmedName ||
        (!trimmedQ &&
          !hasStructuredMediaId(structured) &&
          state.mode !== "browse")
      ) {
        return null;
      }

      const collection = normalizeCollection(meta?.collection);
      const tags = normalizeTags(meta?.tags);

      const recipe: SavedSearchRecipe = {
        id: generateId(),
        name: trimmedName,
        state: cloneUrlSearchState(state),
        createdAt: Date.now(),
        ...(collection ? { collection } : {}),
        ...(tags ? { tags } : {}),
      };

      setRawSaved((prev) => {
        const current = sanitizeSavedSearchesList(prev);
        return [recipe, ...current].slice(0, MAX_SAVED_SEARCHES);
      });

      return recipe;
    },
    [setRawSaved]
  );

  const updateSavedSearch = useCallback(
    (id: string, patch: UpdateSavedSearchPatch): SavedSearchRecipe | null => {
      let updatedRecipe: SavedSearchRecipe | null = null;
      setRawSaved((prev) => {
        const current = sanitizeSavedSearchesList(prev);
        return current.map((recipe) => {
          if (recipe.id !== id) return recipe;

          const nextName =
            patch.name !== undefined ? patch.name.trim() : recipe.name;
          if (!nextName) return recipe;

          const nextCollection =
            patch.collection !== undefined
              ? normalizeCollection(patch.collection)
              : recipe.collection;
          const nextTags =
            patch.tags !== undefined ? normalizeTags(patch.tags) : recipe.tags;
          const nextState =
            patch.state !== undefined
              ? cloneUrlSearchState(patch.state)
              : recipe.state;

          const next: SavedSearchRecipe = {
            id: recipe.id,
            name: nextName,
            state: nextState,
            createdAt: recipe.createdAt,
            ...(nextCollection ? { collection: nextCollection } : {}),
            ...(nextTags ? { tags: nextTags } : {}),
            ...(recipe.lastRunAt !== undefined
              ? { lastRunAt: recipe.lastRunAt }
              : {}),
            ...(recipe.lastSeenKeys !== undefined
              ? { lastSeenKeys: recipe.lastSeenKeys }
              : {}),
            ...(recipe.lastUnseenCount !== undefined
              ? { lastUnseenCount: recipe.lastUnseenCount }
              : {}),
            ...(recipe.lastCheckStatus !== undefined
              ? { lastCheckStatus: recipe.lastCheckStatus }
              : {}),
          };
          updatedRecipe = next;
          return next;
        });
      });
      return updatedRecipe;
    },
    [setRawSaved]
  );

  const recordSavedSearchRun = useCallback(
    (id: string, resultKeys: string[], runAt: number = Date.now()) => {
      const normalizedKeys = normalizeLastSeenKeys(resultKeys) ?? [];
      const timestamp =
        typeof runAt === "number" && Number.isFinite(runAt) && runAt > 0
          ? Math.floor(runAt)
          : Date.now();
      setRawSaved((prev) => {
        const current = sanitizeSavedSearchesList(prev);
        return current.map((recipe) => {
          if (recipe.id !== id) return recipe;
          return {
            ...recipe,
            lastRunAt: timestamp,
            lastSeenKeys: normalizedKeys,
            lastUnseenCount: 0,
            lastCheckStatus: "ok",
          };
        });
      });
    },
    [setRawSaved]
  );

  const recordSavedSearchCheck = useCallback(
    (
      id: string,
      outcome:
        | { status: "ok"; unseenCount: number; checkedAt?: number }
        | { status: "error"; checkedAt?: number }
    ) => {
      const timestamp =
        typeof outcome.checkedAt === "number" &&
        Number.isFinite(outcome.checkedAt) &&
        outcome.checkedAt > 0
          ? Math.floor(outcome.checkedAt)
          : Date.now();
      setRawSaved((prev) => {
        const current = sanitizeSavedSearchesList(prev);
        return current.map((recipe) => {
          if (recipe.id !== id) return recipe;
          if (outcome.status === "error") {
            return {
              ...recipe,
              lastCheckStatus: "error",
            };
          }
          return {
            ...recipe,
            lastRunAt: timestamp,
            lastUnseenCount: Math.max(0, Math.floor(outcome.unseenCount)),
            lastCheckStatus: "ok",
          };
        });
      });
    },
    [setRawSaved]
  );

  const deleteSavedSearch = useCallback(
    (id: string) => {
      setRawSaved((prev) =>
        sanitizeSavedSearchesList(prev).filter((r) => r.id !== id)
      );
    },
    [setRawSaved]
  );

  const importSavedSearches = useCallback(
    (incoming: SavedSearchRecipe[], mode: "merge" | "replace"): number => {
      let importedCount = 0;
      setRawSaved((prev) => {
        const sanitizedIncoming = sanitizeSavedSearchesList(incoming);
        if (mode === "replace") {
          importedCount = sanitizedIncoming.length;
          return sanitizedIncoming;
        }
        const current = sanitizeSavedSearchesList(prev);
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
    updateSavedSearch,
    recordSavedSearchRun,
    recordSavedSearchCheck,
    deleteSavedSearch,
    importSavedSearches,
  };
}
