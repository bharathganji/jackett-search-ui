import { useCallback, useMemo } from "react";

import { getResultKey, normalizeSearchResult } from "@/lib/resultNormalizer";
import type { JackettSearchResult } from "@/types/search";

import { useLocalStorage } from "./usePersistentState";

export interface SavedTorrent extends JackettSearchResult {
  savedKey: string;
  savedAt: string;
  collection?: string | undefined;
  tags?: string[] | undefined;
}

export const SAVED_TORRENTS_STORAGE_KEY = "jackett-saved-torrents";
export const MAX_SAVED_TORRENTS = 200;

function normalizeCollectionName(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim().slice(0, 40);
  return trimmed || undefined;
}

function normalizeMetaTags(raw: unknown): string[] | undefined {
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
  const collection = normalizeCollectionName(record.collection);
  const tags = normalizeMetaTags(record.tags);
  return {
    ...normalized,
    savedKey,
    savedAt,
    ...(collection ? { collection } : {}),
    ...(tags ? { tags } : {}),
  };
}

function sanitizeSavedTorrents(raw: unknown): SavedTorrent[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const next: SavedTorrent[] = [];
  for (const entry of raw) {
    if (next.length >= MAX_SAVED_TORRENTS) break;
    const normalized = normalizeSavedTorrent(entry);
    if (!normalized || seen.has(normalized.savedKey)) continue;
    seen.add(normalized.savedKey);
    next.push(normalized);
  }
  return next;
}

const DEFAULT_SAVED_TORRENTS: SavedTorrent[] = [];

export function useSavedTorrents() {
  const [savedTorrents, setSavedTorrents] = useLocalStorage<SavedTorrent[]>(
    SAVED_TORRENTS_STORAGE_KEY,
    DEFAULT_SAVED_TORRENTS,
    { sanitize: sanitizeSavedTorrents }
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

  const updateSavedMeta = useCallback(
    (
      savedKey: string,
      meta: {
        collection?: string | undefined;
        tags?: string[] | undefined;
      }
    ) => {
      setSavedTorrents((prev) =>
        prev.map((item) => {
          if (item.savedKey !== savedKey) return item;
          const nextCollection =
            "collection" in meta
              ? normalizeCollectionName(meta.collection)
              : item.collection;
          const nextTags =
            "tags" in meta ? normalizeMetaTags(meta.tags) : item.tags;
          const updated: SavedTorrent = { ...item };
          if (nextCollection) updated.collection = nextCollection;
          else delete updated.collection;
          if (nextTags) updated.tags = nextTags;
          else delete updated.tags;
          return updated;
        })
      );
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
    updateSavedMeta,
    removeSaved,
    clearSaved,
    importSavedTorrents,
  };
}
