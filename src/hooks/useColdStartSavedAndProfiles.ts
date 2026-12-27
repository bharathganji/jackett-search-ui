import { useCallback, useMemo, useRef, useState } from "react";

import type { SavedAndProfilesSnapshot } from "@/components/lazy/SavedAndProfilesController";
import type { IndexerProfile } from "@/hooks/useIndexerProfiles";
import type {
  SavedSearchCheckBatchEntry,
  SavedSearchCheckOutcome,
  SavedSearchMetaInput,
  SavedSearchRecipe,
  UpdateSavedSearchPatch,
} from "@/hooks/useSavedSearches";
import {
  readColdStartIndexerProfiles,
  readColdStartSavedSearches,
} from "@/lib/coldStartStorageReaders";
import type { UrlSearchState } from "@/lib/urlSearchStateDefaults";

type PendingSnapshotOp = (snapshot: SavedAndProfilesSnapshot) => void;

export function useColdStartSavedAndProfiles(initialMounted: boolean) {
  const [mounted, setMounted] = useState(initialMounted);
  const [snapshot, setSnapshot] = useState<SavedAndProfilesSnapshot | null>(
    null
  );
  const [coldSavedSearches] = useState<SavedSearchRecipe[]>(() =>
    readColdStartSavedSearches()
  );
  const [coldProfiles, setColdProfiles] = useState<IndexerProfile[]>(() =>
    readColdStartIndexerProfiles()
  );
  const pendingOpsRef = useRef<PendingSnapshotOp[]>([]);

  const mount = useCallback(() => {
    setMounted(true);
  }, []);

  const enqueueOp = useCallback((op: PendingSnapshotOp) => {
    pendingOpsRef.current.push(op);
    setMounted(true);
  }, []);

  const publish = useCallback((next: SavedAndProfilesSnapshot) => {
    setSnapshot(next);
    const queued = pendingOpsRef.current.splice(0);
    for (const op of queued) op(next);
  }, []);

  const fallbackSavedSearchesState = useMemo<
    SavedAndProfilesSnapshot["savedSearchesState"]
  >(
    () => ({
      savedSearches: coldSavedSearches,
      saveSearch: (
        name: string,
        state: UrlSearchState,
        meta?: SavedSearchMetaInput
      ) => {
        enqueueOp((snap) =>
          snap.savedSearchesState.saveSearch(name, state, meta)
        );
        return null;
      },
      updateSavedSearch: (id: string, patch: UpdateSavedSearchPatch) => {
        enqueueOp((snap) =>
          snap.savedSearchesState.updateSavedSearch(id, patch)
        );
        return null;
      },
      recordSavedSearchRun: (id: string, keys: string[], runAt?: number) => {
        enqueueOp((snap) =>
          snap.savedSearchesState.recordSavedSearchRun(id, keys, runAt)
        );
      },
      recordSavedSearchCheck: (
        id: string,
        outcome: SavedSearchCheckOutcome
      ) => {
        enqueueOp((snap) =>
          snap.savedSearchesState.recordSavedSearchCheck(id, outcome)
        );
      },
      recordSavedSearchChecksBatch: (
        entries: readonly SavedSearchCheckBatchEntry[]
      ) => {
        enqueueOp((snap) =>
          snap.savedSearchesState.recordSavedSearchChecksBatch(entries)
        );
      },
      deleteSavedSearch: (id: string) => {
        enqueueOp((snap) => snap.savedSearchesState.deleteSavedSearch(id));
      },
      importSavedSearches: (
        incoming: SavedSearchRecipe[],
        mode: "merge" | "replace"
      ) => {
        enqueueOp((snap) =>
          snap.savedSearchesState.importSavedSearches(incoming, mode)
        );
        return 0;
      },
    }),
    [coldSavedSearches, enqueueOp]
  );

  const fallbackIndexerProfilesState = useMemo<
    SavedAndProfilesSnapshot["indexerProfilesState"]
  >(
    () => ({
      profiles: coldProfiles,
      createProfile: (name: string, indexerIds: string[]) => {
        const trimmedName = name.trim();
        const uniqueIds = Array.from(
          new Set(indexerIds.map((id) => id.trim()).filter(Boolean))
        );
        if (!trimmedName || uniqueIds.length === 0) {
          return null;
        }
        enqueueOp((snap) =>
          snap.indexerProfilesState.createProfile(trimmedName, uniqueIds)
        );
        const now = Date.now();
        return {
          id: `pending-profile-${now}-${Math.random().toString(36).slice(2, 8)}`,
          name: trimmedName,
          indexerIds: uniqueIds,
          createdAt: now,
          updatedAt: now,
        };
      },
      renameProfile: (id: string, nextName: string) => {
        const trimmedName = nextName.trim();
        if (!trimmedName || !coldProfiles.some((p) => p.id === id)) {
          return false;
        }
        const now = Date.now();
        setColdProfiles((prev) =>
          prev.map((p) =>
            p.id === id ? { ...p, name: trimmedName, updatedAt: now } : p
          )
        );
        enqueueOp((snap) =>
          snap.indexerProfilesState.renameProfile(id, trimmedName)
        );
        return true;
      },
      updateProfile: (id: string, indexerIds: string[]) => {
        const uniqueIds = Array.from(
          new Set(indexerIds.map((item) => item.trim()).filter(Boolean))
        );
        if (uniqueIds.length === 0 || !coldProfiles.some((p) => p.id === id)) {
          return false;
        }
        const now = Date.now();
        setColdProfiles((prev) =>
          prev.map((p) =>
            p.id === id ? { ...p, indexerIds: uniqueIds, updatedAt: now } : p
          )
        );
        enqueueOp((snap) =>
          snap.indexerProfilesState.updateProfile(id, uniqueIds)
        );
        return true;
      },
      deleteProfile: (id: string) => {
        enqueueOp((snap) => snap.indexerProfilesState.deleteProfile(id));
      },
      importProfiles: (
        incoming: IndexerProfile[],
        mode: "merge" | "replace"
      ) => {
        enqueueOp((snap) =>
          snap.indexerProfilesState.importProfiles(incoming, mode)
        );
        return 0;
      },
    }),
    [coldProfiles, enqueueOp]
  );

  return {
    savedAndProfilesMounted: mounted,
    mountSavedAndProfiles: mount,
    publishSavedAndProfiles: publish,
    savedSearchesState:
      snapshot?.savedSearchesState ?? fallbackSavedSearchesState,
    indexerProfilesState:
      snapshot?.indexerProfilesState ?? fallbackIndexerProfilesState,
  };
}
