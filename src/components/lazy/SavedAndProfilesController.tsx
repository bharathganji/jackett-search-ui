import { useEffect } from "react";

import { useIndexerProfiles } from "@/hooks/useIndexerProfiles";
import { useSavedSearches } from "@/hooks/useSavedSearches";

export interface SavedAndProfilesSnapshot {
  savedSearchesState: ReturnType<typeof useSavedSearches>;
  indexerProfilesState: ReturnType<typeof useIndexerProfiles>;
}

interface SavedAndProfilesControllerProps {
  onPublish: (snapshot: SavedAndProfilesSnapshot) => void;
}

export function SavedAndProfilesController({
  onPublish,
}: SavedAndProfilesControllerProps) {
  const savedSearchesState = useSavedSearches();
  const indexerProfilesState = useIndexerProfiles();

  useEffect(() => {
    onPublish({ savedSearchesState, indexerProfilesState });
  }, [indexerProfilesState, onPublish, savedSearchesState]);

  return null;
}
