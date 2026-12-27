import { useCallback, useMemo } from "react";

import {
  MAX_SAVED_SEARCHES,
  type SavedSearchRecipe,
  cloneUrlSearchState,
  normalizeCollection,
  normalizeLastCheckError,
  normalizeLastSeenKeys,
  normalizeTags,
  sanitizeSavedSearchesLight,
} from "@/lib/savedSearchCore";
import {
  hasStructuredMediaId,
  normalizeStructuredSearchParams,
} from "@/lib/structuredSearch";
import type { UrlSearchState } from "@/lib/urlSearchStateDefaults";

import { useLocalStorage } from "./usePersistentState";

export const SAVED_SEARCHES_STORAGE_KEY = "jackett-saved-searches";
export { MAX_SAVED_SEARCHES, type SavedSearchRecipe };

export interface SavedSearchMetaInput {
  collection?: string | undefined;
  tags?: string[] | undefined;
}

export interface UpdateSavedSearchPatch {
  name?: string | undefined;
  collection?: string | undefined;
  tags?: string[] | undefined;
  state?: UrlSearchState | undefined;
  autoCheck?: boolean | undefined;
}

const sanitizeSavedSearchesList = sanitizeSavedSearchesLight;

function generateId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `search-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export type SavedSearchCheckOutcome =
  | { status: "ok"; unseenCount: number; checkedAt?: number | undefined }
  | {
      status: "error";
      error?: string | undefined;
      checkedAt?: number | undefined;
    };

export interface SavedSearchCheckBatchEntry {
  id: string;
  outcome: SavedSearchCheckOutcome;
}

function resolveCheckTimestamp(checkedAt?: number): number {
  return typeof checkedAt === "number" &&
    Number.isFinite(checkedAt) &&
    checkedAt > 0
    ? Math.floor(checkedAt)
    : Date.now();
}

function applyCheckOutcomeToRecipe(
  recipe: SavedSearchRecipe,
  outcome: SavedSearchCheckOutcome,
  fallbackNow: number
): SavedSearchRecipe {
  const { lastCheckError: _prevError, ...base } = recipe;
  if (outcome.status === "error") {
    const lastCheckError = normalizeLastCheckError(outcome.error);
    return {
      ...base,
      lastCheckStatus: "error",
      ...(lastCheckError !== undefined ? { lastCheckError } : {}),
    };
  }
  const timestamp =
    outcome.checkedAt !== undefined
      ? resolveCheckTimestamp(outcome.checkedAt)
      : fallbackNow;
  return {
    ...base,
    lastRunAt: timestamp,
    lastUnseenCount: Math.max(0, Math.floor(outcome.unseenCount)),
    lastCheckStatus: "ok",
  };
}

export function useSavedSearches() {
  const [savedSearches, setRawSaved] = useLocalStorage<SavedSearchRecipe[]>(
    SAVED_SEARCHES_STORAGE_KEY,
    [],
    { sanitize: sanitizeSavedSearchesList }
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
          const nextAutoCheck =
            patch.autoCheck !== undefined ? patch.autoCheck : recipe.autoCheck;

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
            ...(recipe.lastCheckError !== undefined
              ? { lastCheckError: recipe.lastCheckError }
              : {}),
            ...(nextAutoCheck === false ? { autoCheck: false } : {}),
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
          const { lastCheckError: _prevError, ...base } = recipe;
          return {
            ...base,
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
    (id: string, outcome: SavedSearchCheckOutcome) => {
      const fallbackNow = resolveCheckTimestamp(outcome.checkedAt);
      setRawSaved((prev) => {
        if (!Array.isArray(prev) || prev.length === 0) return prev;
        let changed = false;
        const next = prev.map((recipe) => {
          if (recipe.id !== id) return recipe;
          changed = true;
          return applyCheckOutcomeToRecipe(recipe, outcome, fallbackNow);
        });
        return changed ? next : prev;
      });
    },
    [setRawSaved]
  );

  const recordSavedSearchChecksBatch = useCallback(
    (entries: readonly SavedSearchCheckBatchEntry[]) => {
      if (entries.length === 0) return;
      const outcomesById = new Map<string, SavedSearchCheckOutcome>();
      for (const entry of entries) {
        outcomesById.set(entry.id, entry.outcome);
      }
      const fallbackNow = Date.now();
      setRawSaved((prev) => {
        if (!Array.isArray(prev) || prev.length === 0) return prev;
        let changed = false;
        const next = prev.map((recipe) => {
          const outcome = outcomesById.get(recipe.id);
          if (!outcome) return recipe;
          changed = true;
          return applyCheckOutcomeToRecipe(recipe, outcome, fallbackNow);
        });
        return changed ? next : prev;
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

  return useMemo(
    () => ({
      savedSearches,
      saveSearch,
      updateSavedSearch,
      recordSavedSearchRun,
      recordSavedSearchCheck,
      recordSavedSearchChecksBatch,
      deleteSavedSearch,
      importSavedSearches,
    }),
    [
      savedSearches,
      saveSearch,
      updateSavedSearch,
      recordSavedSearchRun,
      recordSavedSearchCheck,
      recordSavedSearchChecksBatch,
      deleteSavedSearch,
      importSavedSearches,
    ]
  );
}
