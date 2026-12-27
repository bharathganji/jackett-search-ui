import { useEffect } from "react";

import { useIndexerProfiles } from "@/hooks/useIndexerProfiles";
import { useSavedSearches } from "@/hooks/useSavedSearches";
import {
  type WatchlistControllerState,
  useWatchlistAutoPolling,
} from "@/hooks/useWatchlistAutoPolling";

export interface SavedAndProfilesSnapshot {
  savedSearchesState: ReturnType<typeof useSavedSearches>;
  indexerProfilesState: ReturnType<typeof useIndexerProfiles>;
  watchlistState: WatchlistControllerState;
}

interface SavedAndProfilesControllerProps {
  isIncognito: boolean;
  onPublish: (snapshot: SavedAndProfilesSnapshot) => void;
}

export function SavedAndProfilesController({
  isIncognito,
  onPublish,
}: SavedAndProfilesControllerProps) {
  const savedSearchesState = useSavedSearches();
  const indexerProfilesState = useIndexerProfiles();
  const watchlistState = useWatchlistAutoPolling({
    savedSearches: savedSearchesState.savedSearches,
    isIncognito,
    onRecordCheck: savedSearchesState.recordSavedSearchCheck,
    onRecordChecksBatch: savedSearchesState.recordSavedSearchChecksBatch,
  });

  useEffect(() => {
    onPublish({ savedSearchesState, indexerProfilesState, watchlistState });
  }, [indexerProfilesState, onPublish, savedSearchesState, watchlistState]);

  return null;
}
