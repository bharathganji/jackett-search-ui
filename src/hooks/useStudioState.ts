import { useCallback, useState } from "react";

import type { StudioTab } from "@/components/studio/QualityRulesStudioModal";
import { toast } from "@/lib/toast";

import { useQualityProfiles } from "./useQualityProfiles";
import { useReleaseRules } from "./useReleaseRules";

export function useStudioState() {
  const qualityProfilesState = useQualityProfiles();
  const releaseRulesState = useReleaseRules();
  const [studioModalOpen, setStudioModalOpen] = useState(false);
  const [studioInitialTab, setStudioInitialTab] =
    useState<StudioTab>("profiles");

  const openStudio = useCallback((tab: StudioTab = "profiles") => {
    setStudioInitialTab(tab);
    setStudioModalOpen(true);
  }, []);

  const closeStudio = useCallback(() => {
    setStudioModalOpen(false);
  }, []);

  const handleBlockReleaseGroup = useCallback(
    (group: string) => {
      const added = releaseRulesState.addBlockedGroup(group);
      if (!added) return;
      toast.info(`Blocked release group "${group}" globally`, undefined, {
        label: "Undo",
        onClick: () => releaseRulesState.removeBlockedGroup(group),
      });
    },
    [releaseRulesState]
  );

  return {
    qualityProfilesState,
    releaseRulesState,
    studioModalOpen,
    studioInitialTab,
    openStudio,
    closeStudio,
    handleBlockReleaseGroup,
  };
}
