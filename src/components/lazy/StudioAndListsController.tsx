import { memo, useCallback, useEffect, useMemo } from "react";

import { useStudioActions } from "@/contexts/StudioContext";
import { useHiddenReleases } from "@/hooks/useHiddenReleases";
import { useSavedTorrents } from "@/hooks/useSavedTorrents";
import { useStudioState } from "@/hooks/useStudioState";
import { toast } from "@/lib/toast";
import type { JackettSearchResult } from "@/types/search";

export interface StudioAndListsSnapshot {
  studio: ReturnType<typeof useStudioState>;
  savedTorrentsState: ReturnType<typeof useSavedTorrents>;
  hiddenReleasesState: ReturnType<typeof useHiddenReleases>;
  handleHideResult: (result: JackettSearchResult) => void;
  handleHideMany: (items: JackettSearchResult[]) => void;
}

interface StudioAndListsControllerProps {
  onSnapshot?: (snapshot: StudioAndListsSnapshot) => void;
}

export const StudioAndListsController = memo(function StudioAndListsController({
  onSnapshot,
}: StudioAndListsControllerProps) {
  const studioActions = useStudioActions();
  const studio = useStudioState();
  const savedTorrentsState = useSavedTorrents();
  const hiddenReleasesState = useHiddenReleases();

  const handleHideResult = useCallback(
    (result: JackettSearchResult) => {
      const key = hiddenReleasesState.hideRelease(result);
      toast.info(`Hidden "${result.Title}"`, undefined, {
        label: "Undo",
        onClick: () => hiddenReleasesState.unhideKeys([key]),
      });
    },
    [hiddenReleasesState]
  );

  const handleHideMany = useCallback(
    (items: JackettSearchResult[]) => {
      const keys = hiddenReleasesState.hideMany(items);
      if (keys.length === 0) return;
      toast.info(
        `Hidden ${keys.length} release${keys.length === 1 ? "" : "s"}`,
        undefined,
        {
          label: "Undo",
          onClick: () => hiddenReleasesState.unhideKeys(keys),
        }
      );
    },
    [hiddenReleasesState]
  );

  const snapshot = useMemo<StudioAndListsSnapshot>(
    () => ({
      studio,
      savedTorrentsState,
      hiddenReleasesState,
      handleHideResult,
      handleHideMany,
    }),
    [
      handleHideMany,
      handleHideResult,
      hiddenReleasesState,
      savedTorrentsState,
      studio,
    ]
  );

  useEffect(() => {
    studioActions?.publishStudioSnapshot(snapshot);
    onSnapshot?.(snapshot);
  }, [onSnapshot, snapshot, studioActions]);

  return null;
});
