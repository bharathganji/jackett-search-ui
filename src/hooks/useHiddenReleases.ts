import { useCallback, useMemo } from "react";

import { getResultKey } from "@/lib/resultNormalizer";
import type { JackettSearchResult } from "@/types/search";

import { useLocalStorage } from "./usePersistentState";

export const HIDDEN_RELEASES_STORAGE_KEY = "jackett-hidden-releases";
export const MAX_HIDDEN_RELEASES = 500;

export interface HiddenReleaseEntry {
  key: string;
  title: string;
  hiddenAt: string;
}

export function normalizeHiddenRelease(
  raw: unknown
): HiddenReleaseEntry | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  if (typeof record.key !== "string" || !record.key.trim()) return null;
  const key = record.key.trim().slice(0, 200);
  const title =
    typeof record.title === "string" && record.title.trim()
      ? record.title.trim().slice(0, 300)
      : key;
  const hiddenAt =
    typeof record.hiddenAt === "string" &&
    !Number.isNaN(Date.parse(record.hiddenAt))
      ? record.hiddenAt
      : new Date().toISOString();
  return { key, title, hiddenAt };
}

export function useHiddenReleases() {
  const [rawHidden, setRawHidden] = useLocalStorage<HiddenReleaseEntry[]>(
    HIDDEN_RELEASES_STORAGE_KEY,
    []
  );

  const hiddenReleases = useMemo<HiddenReleaseEntry[]>(() => {
    if (!Array.isArray(rawHidden)) return [];
    const seen = new Set<string>();
    const valid: HiddenReleaseEntry[] = [];
    for (const item of rawHidden) {
      const normalized = normalizeHiddenRelease(item);
      if (!normalized || seen.has(normalized.key)) continue;
      seen.add(normalized.key);
      valid.push(normalized);
      if (valid.length >= MAX_HIDDEN_RELEASES) break;
    }
    return valid;
  }, [rawHidden]);

  const hiddenKeys = useMemo(
    () => new Set(hiddenReleases.map((entry) => entry.key)),
    [hiddenReleases]
  );

  const hideRelease = useCallback(
    (result: JackettSearchResult): string => {
      const key = getResultKey(result);
      const now = new Date().toISOString();
      setRawHidden((prev) => {
        const current = Array.isArray(prev)
          ? prev
              .map(normalizeHiddenRelease)
              .filter((e): e is HiddenReleaseEntry => e !== null)
          : [];
        if (current.some((e) => e.key === key)) return current;
        return [
          { key, title: result.Title || key, hiddenAt: now },
          ...current,
        ].slice(0, MAX_HIDDEN_RELEASES);
      });
      return key;
    },
    [setRawHidden]
  );

  const hideMany = useCallback(
    (results: JackettSearchResult[]): string[] => {
      const addedKeys: string[] = [];
      const now = new Date().toISOString();
      setRawHidden((prev) => {
        const current = Array.isArray(prev)
          ? prev
              .map(normalizeHiddenRelease)
              .filter((e): e is HiddenReleaseEntry => e !== null)
          : [];
        const existing = new Set(current.map((e) => e.key));
        const additions: HiddenReleaseEntry[] = [];
        for (const r of results) {
          const key = getResultKey(r);
          if (existing.has(key)) continue;
          existing.add(key);
          addedKeys.push(key);
          additions.push({ key, title: r.Title || key, hiddenAt: now });
        }
        if (additions.length === 0) return current;
        return [...additions, ...current].slice(0, MAX_HIDDEN_RELEASES);
      });
      return addedKeys;
    },
    [setRawHidden]
  );

  const unhideKeys = useCallback(
    (keys: readonly string[]) => {
      if (keys.length === 0) return;
      const toRemove = new Set(keys);
      setRawHidden((prev) => {
        if (!Array.isArray(prev)) return [];
        return prev
          .map(normalizeHiddenRelease)
          .filter(
            (e): e is HiddenReleaseEntry => e !== null && !toRemove.has(e.key)
          );
      });
    },
    [setRawHidden]
  );

  const clearHidden = useCallback(() => {
    setRawHidden([]);
  }, [setRawHidden]);

  const importHiddenReleases = useCallback(
    (incoming: HiddenReleaseEntry[], mode: "merge" | "replace"): number => {
      let importedCount = 0;
      setRawHidden((prev) => {
        const sanitized = incoming
          .map(normalizeHiddenRelease)
          .filter((e): e is HiddenReleaseEntry => e !== null);
        if (mode === "replace") {
          const seen = new Set<string>();
          const next: HiddenReleaseEntry[] = [];
          for (const item of sanitized) {
            if (next.length >= MAX_HIDDEN_RELEASES) break;
            if (seen.has(item.key)) continue;
            seen.add(item.key);
            next.push(item);
          }
          importedCount = next.length;
          return next;
        }
        const current = Array.isArray(prev)
          ? prev
              .map(normalizeHiddenRelease)
              .filter((e): e is HiddenReleaseEntry => e !== null)
          : [];
        const seen = new Set(current.map((e) => e.key));
        const merged = [...current];
        let added = 0;
        for (const item of sanitized) {
          if (merged.length >= MAX_HIDDEN_RELEASES) break;
          if (seen.has(item.key)) continue;
          seen.add(item.key);
          merged.push(item);
          added += 1;
        }
        importedCount = added;
        return merged.slice(0, MAX_HIDDEN_RELEASES);
      });
      return importedCount;
    },
    [setRawHidden]
  );

  return {
    hiddenReleases,
    hiddenKeys,
    hiddenCount: hiddenReleases.length,
    hideRelease,
    hideMany,
    unhideKeys,
    clearHidden,
    importHiddenReleases,
  };
}
