import { useCallback, useMemo } from "react";

import { getResultKey } from "@/lib/resultNormalizer";
import type { JackettSearchResult } from "@/types/search";

import { useLocalStorage } from "./usePersistentState";

export interface SavedTorrent extends JackettSearchResult {
  savedKey: string;
  savedAt: string;
}

const STORAGE_KEY = "jackett-saved-torrents";
export const MAX_SAVED_TORRENTS = 200;

export function useSavedTorrents() {
  const [savedTorrents, setSavedTorrents] = useLocalStorage<SavedTorrent[]>(
    STORAGE_KEY,
    []
  );

  const savedKeys = useMemo(
    () => new Set(savedTorrents.map((item) => item.savedKey)),
    [savedTorrents]
  );

  const isSaved = useCallback(
    (result: JackettSearchResult) => savedKeys.has(getResultKey(result)),
    [savedKeys]
  );

  const toggleSave = useCallback(
    (result: JackettSearchResult): boolean => {
      const key = getResultKey(result);
      let added = false;
      setSavedTorrents((prev) => {
        const exists = prev.some((item) => item.savedKey === key);
        if (exists) {
          added = false;
          return prev.filter((item) => item.savedKey !== key);
        }
        added = true;
        const nextEntry: SavedTorrent = {
          ...result,
          savedKey: key,
          savedAt: new Date().toISOString(),
        };
        return [nextEntry, ...prev].slice(0, MAX_SAVED_TORRENTS);
      });
      return added;
    },
    [setSavedTorrents]
  );

  const saveMany = useCallback(
    (results: JackettSearchResult[]): number => {
      let addedCount = 0;
      setSavedTorrents((prev) => {
        const existingKeys = new Set(prev.map((item) => item.savedKey));
        const now = new Date().toISOString();
        const additions: SavedTorrent[] = [];
        for (const result of results) {
          const key = getResultKey(result);
          if (!existingKeys.has(key)) {
            existingKeys.add(key);
            additions.push({
              ...result,
              savedKey: key,
              savedAt: now,
            });
          }
        }
        addedCount = additions.length;
        if (additions.length === 0) return prev;
        return [...additions, ...prev].slice(0, MAX_SAVED_TORRENTS);
      });
      return addedCount;
    },
    [setSavedTorrents]
  );

  const removeSaved = useCallback(
    (savedKey: string) => {
      setSavedTorrents((prev) =>
        prev.filter((item) => item.savedKey !== savedKey)
      );
    },
    [setSavedTorrents]
  );

  const clearSaved = useCallback(() => {
    setSavedTorrents([]);
  }, [setSavedTorrents]);

  return {
    savedTorrents,
    savedKeys,
    isSaved,
    toggleSave,
    saveMany,
    removeSaved,
    clearSaved,
  };
}
