import { useCallback, useMemo } from "react";

import { getResultKey, normalizeSearchResult } from "@/lib/resultNormalizer";
import type { JackettSearchResult } from "@/types/search";

import { useLocalStorage } from "./usePersistentState";

export interface SavedTorrent extends JackettSearchResult {
  savedKey: string;
  savedAt: string;
}

export const SAVED_TORRENTS_STORAGE_KEY = "jackett-saved-torrents";
export const MAX_SAVED_TORRENTS = 200;

export function normalizeSavedTorrent(raw: unknown): SavedTorrent | null {
  const normalized = normalizeSearchResult(raw);
  if (!normalized) return null;
  const record = raw as Record<string, unknown>;
  const savedKey =
    typeof record.savedKey === "string" && record.savedKey.trim()
      ? record.savedKey.trim()
      : getResultKey(normalized);
  const savedAt =
    typeof record.savedAt === "string" &&
    !Number.isNaN(Date.parse(record.savedAt))
      ? record.savedAt
      : new Date().toISOString();
  return {
    ...normalized,
    savedKey,
    savedAt,
  };
}

export function useSavedTorrents() {
  const [savedTorrents, setSavedTorrents] = useLocalStorage<SavedTorrent[]>(
    SAVED_TORRENTS_STORAGE_KEY,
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

  const importSavedTorrents = useCallback(
    (incoming: SavedTorrent[], mode: "merge" | "replace"): number => {
      let importedCount = 0;
      setSavedTorrents((prev) => {
        const sanitizedIncoming = incoming
          .map(normalizeSavedTorrent)
          .filter((t): t is SavedTorrent => t !== null);
        if (mode === "replace") {
          const seen = new Set<string>();
          const next: SavedTorrent[] = [];
          for (const item of sanitizedIncoming) {
            if (next.length >= MAX_SAVED_TORRENTS) break;
            if (seen.has(item.savedKey)) continue;
            seen.add(item.savedKey);
            next.push(item);
          }
          importedCount = next.length;
          return next;
        }
        const current = Array.isArray(prev)
          ? prev
              .map(normalizeSavedTorrent)
              .filter((t): t is SavedTorrent => t !== null)
          : [];
        const seen = new Set(current.map((t) => t.savedKey));
        const merged = [...current];
        let added = 0;
        for (const item of sanitizedIncoming) {
          if (merged.length >= MAX_SAVED_TORRENTS) break;
          if (seen.has(item.savedKey)) continue;
          seen.add(item.savedKey);
          merged.push(item);
          added += 1;
        }
        importedCount = added;
        return merged.slice(0, MAX_SAVED_TORRENTS);
      });
      return importedCount;
    },
    [setSavedTorrents]
  );

  return {
    savedTorrents,
    savedKeys,
    isSaved,
    toggleSave,
    saveMany,
    removeSaved,
    clearSaved,
    importSavedTorrents,
  };
}
