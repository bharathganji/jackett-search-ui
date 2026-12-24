import { useCallback, useMemo } from "react";

import { useLocalStorage } from "./usePersistentState";

export const INDEXER_PROFILES_STORAGE_KEY = "jackett-indexer-profiles";
export const MAX_INDEXER_PROFILES = 25;

export interface IndexerProfile {
  id: string;
  name: string;
  indexerIds: string[];
  createdAt: number;
  updatedAt: number;
}

export function normalizeIndexerProfile(raw: unknown): IndexerProfile | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  if (
    typeof record.id !== "string" ||
    !record.id.trim() ||
    typeof record.name !== "string" ||
    !record.name.trim() ||
    !Array.isArray(record.indexerIds)
  ) {
    return null;
  }

  const indexerIds = Array.from(
    new Set(
      record.indexerIds
        .filter(
          (id): id is string => typeof id === "string" && id.trim().length > 0
        )
        .map((id) => id.trim())
    )
  );

  if (indexerIds.length === 0) return null;

  const now = Date.now();
  return {
    id: record.id.trim(),
    name: record.name.trim(),
    indexerIds,
    createdAt:
      typeof record.createdAt === "number" && Number.isFinite(record.createdAt)
        ? record.createdAt
        : now,
    updatedAt:
      typeof record.updatedAt === "number" && Number.isFinite(record.updatedAt)
        ? record.updatedAt
        : now,
  };
}

const normalizeProfile = normalizeIndexerProfile;

function generateId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `profile-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useIndexerProfiles() {
  const [rawProfiles, setRawProfiles] = useLocalStorage<IndexerProfile[]>(
    INDEXER_PROFILES_STORAGE_KEY,
    []
  );

  const profiles = useMemo<IndexerProfile[]>(() => {
    if (!Array.isArray(rawProfiles)) return [];
    const seen = new Set<string>();
    const valid: IndexerProfile[] = [];
    for (const item of rawProfiles) {
      const normalized = normalizeProfile(item);
      if (!normalized || seen.has(normalized.id)) continue;
      seen.add(normalized.id);
      valid.push(normalized);
      if (valid.length >= MAX_INDEXER_PROFILES) break;
    }
    return valid;
  }, [rawProfiles]);

  const createProfile = useCallback(
    (name: string, indexerIds: string[]): IndexerProfile | null => {
      const trimmedName = name.trim();
      const uniqueIds = Array.from(
        new Set(indexerIds.map((id) => id.trim()).filter(Boolean))
      );
      if (!trimmedName || uniqueIds.length === 0) {
        return null;
      }

      const now = Date.now();
      const profile: IndexerProfile = {
        id: generateId(),
        name: trimmedName,
        indexerIds: uniqueIds,
        createdAt: now,
        updatedAt: now,
      };

      setRawProfiles((prev) => {
        const current = Array.isArray(prev)
          ? prev
              .map(normalizeProfile)
              .filter((p): p is IndexerProfile => p !== null)
          : [];
        return [profile, ...current].slice(0, MAX_INDEXER_PROFILES);
      });

      return profile;
    },
    [setRawProfiles]
  );

  const renameProfile = useCallback(
    (id: string, nextName: string): boolean => {
      const trimmedName = nextName.trim();
      if (!trimmedName) return false;
      let updated = false;
      setRawProfiles((prev) => {
        const current = Array.isArray(prev)
          ? prev
              .map(normalizeProfile)
              .filter((p): p is IndexerProfile => p !== null)
          : [];
        return current.map((p) => {
          if (p.id === id) {
            updated = true;
            return { ...p, name: trimmedName, updatedAt: Date.now() };
          }
          return p;
        });
      });
      return updated;
    },
    [setRawProfiles]
  );

  const updateProfile = useCallback(
    (id: string, indexerIds: string[]): boolean => {
      const uniqueIds = Array.from(
        new Set(indexerIds.map((item) => item.trim()).filter(Boolean))
      );
      if (uniqueIds.length === 0) return false;
      let updated = false;
      setRawProfiles((prev) => {
        const current = Array.isArray(prev)
          ? prev
              .map(normalizeProfile)
              .filter((p): p is IndexerProfile => p !== null)
          : [];
        return current.map((p) => {
          if (p.id === id) {
            updated = true;
            return { ...p, indexerIds: uniqueIds, updatedAt: Date.now() };
          }
          return p;
        });
      });
      return updated;
    },
    [setRawProfiles]
  );

  const deleteProfile = useCallback(
    (id: string) => {
      setRawProfiles((prev) => {
        if (!Array.isArray(prev)) return [];
        return prev
          .map(normalizeProfile)
          .filter((p): p is IndexerProfile => p !== null && p.id !== id);
      });
    },
    [setRawProfiles]
  );

  const importProfiles = useCallback(
    (incoming: IndexerProfile[], mode: "merge" | "replace"): number => {
      let importedCount = 0;
      setRawProfiles((prev) => {
        const sanitizedIncoming = incoming
          .map(normalizeProfile)
          .filter((p): p is IndexerProfile => p !== null);
        if (mode === "replace") {
          const seen = new Set<string>();
          const next: IndexerProfile[] = [];
          for (const item of sanitizedIncoming) {
            if (next.length >= MAX_INDEXER_PROFILES) break;
            if (seen.has(item.id)) continue;
            seen.add(item.id);
            next.push(item);
          }
          importedCount = next.length;
          return next;
        }
        const current = Array.isArray(prev)
          ? prev
              .map(normalizeProfile)
              .filter((p): p is IndexerProfile => p !== null)
          : [];
        const seen = new Set(current.map((p) => p.id));
        const merged = [...current];
        let added = 0;
        for (const item of sanitizedIncoming) {
          if (merged.length >= MAX_INDEXER_PROFILES) break;
          if (seen.has(item.id)) continue;
          seen.add(item.id);
          merged.push(item);
          added += 1;
        }
        importedCount = added;
        return merged.slice(0, MAX_INDEXER_PROFILES);
      });
      return importedCount;
    },
    [setRawProfiles]
  );

  return useMemo(
    () => ({
      profiles,
      createProfile,
      renameProfile,
      updateProfile,
      deleteProfile,
      importProfiles,
    }),
    [
      profiles,
      createProfile,
      renameProfile,
      updateProfile,
      deleteProfile,
      importProfiles,
    ]
  );
}
