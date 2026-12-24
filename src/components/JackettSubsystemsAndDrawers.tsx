import { type RefObject, Suspense, memo, useCallback, useEffect } from "react";

import {
  useDownloadClientsState,
  useDownloadsActions,
  useDownloadsUi,
} from "@/contexts/DownloadsContext";
import { useStudioSnapshot, useStudioUi } from "@/contexts/StudioContext";
import type { IndexerProfile } from "@/hooks/useIndexerProfiles";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import type { JackettBackupPayload } from "@/lib/backupUtils";
import type { JackettSearchResult, QualityPresetId } from "@/types/search";

import {
  DownloadsSubsystemController,
  JackettDrawers,
  StudioAndListsController,
} from "./jackettLazyChunks";

export interface JackettSubsystemsAndDrawersProps {
  searchPipelineMounted: boolean;
  onCopy: (type: "magnet" | "source" | "infohash", content: string) => void;
  onBulkCopyMagnets: (items: JackettSearchResult[]) => void;
  onExportMagnetsTxt: (items: JackettSearchResult[], filename?: string) => void;
  indexerProfiles: IndexerProfile[];
  importProfiles: (
    incoming: IndexerProfile[],
    mode: "merge" | "replace"
  ) => number;
  savedSearches: SavedSearchRecipe[];
  importSavedSearches: (
    incoming: SavedSearchRecipe[],
    mode: "merge" | "replace"
  ) => number;
  qualityPreset: QualityPresetId;
  onSelectQualityPreset: (preset: QualityPresetId) => void;
  resultsRef: RefObject<JackettSearchResult[]>;
  onNotifyInfo: (msg: string) => void;
}

export const JackettSubsystemsAndDrawers = memo(
  function JackettSubsystemsAndDrawers({
    searchPipelineMounted,
    onCopy,
    onBulkCopyMagnets,
    onExportMagnetsTxt,
    indexerProfiles,
    importProfiles,
    savedSearches,
    importSavedSearches,
    qualityPreset,
    onSelectQualityPreset,
    resultsRef,
    onNotifyInfo,
  }: JackettSubsystemsAndDrawersProps) {
    const downloadsUi = useDownloadsUi();
    const downloadsActions = useDownloadsActions();
    const clientsSlice = useDownloadClientsState();
    const studioUi = useStudioUi();
    const studioSnapshot = useStudioSnapshot();

    useEffect(() => {
      if (searchPipelineMounted) {
        downloadsActions?.mountDownloads();
      }
    }, [downloadsActions, searchPipelineMounted]);

    const shouldMountStudio =
      searchPipelineMounted ||
      Boolean(studioUi?.savedDrawerOpen) ||
      Boolean(studioUi?.backupModalOpen) ||
      Boolean(studioUi?.pendingStudioTab);

    const shouldMountDrawers =
      Boolean(studioUi?.savedDrawerOpen) ||
      Boolean(downloadsUi?.isDownloadsDrawerOpen) ||
      Boolean(studioUi?.backupModalOpen) ||
      Boolean(studioUi?.studioModalOpen);

    const handleImportBackup = useCallback(
      (payload: JackettBackupPayload, mode: "merge" | "replace") => {
        void import("@/lib/shellFallbackActions").then((m) =>
          m.applyShellBackupImport(payload, mode, {
            importProfiles,
            importSavedSearches,
            importSavedTorrents:
              studioSnapshot?.savedTorrentsState.importSavedTorrents,
            importHiddenReleases:
              studioSnapshot?.hiddenReleasesState.importHiddenReleases,
            importCustomProfiles:
              studioSnapshot?.studio.qualityProfilesState.importCustomProfiles,
            importReleaseRules:
              studioSnapshot?.studio.releaseRulesState.importReleaseRules,
            importDownloadClientPrefs:
              clientsSlice?.downloadClientsState.importDownloadClientPrefs,
            setQualityPreset: onSelectQualityPreset,
            notifyInfo: onNotifyInfo,
          })
        );
      },
      [
        clientsSlice?.downloadClientsState.importDownloadClientPrefs,
        importProfiles,
        importSavedSearches,
        onNotifyInfo,
        onSelectQualityPreset,
        studioSnapshot?.hiddenReleasesState.importHiddenReleases,
        studioSnapshot?.savedTorrentsState.importSavedTorrents,
        studioSnapshot?.studio.qualityProfilesState.importCustomProfiles,
        studioSnapshot?.studio.releaseRulesState.importReleaseRules,
      ]
    );

    return (
      <>
        {downloadsUi?.downloadsMounted && (
          <Suspense fallback={null}>
            <DownloadsSubsystemController
              isDownloadsDrawerOpen={downloadsUi.isDownloadsDrawerOpen}
            />
          </Suspense>
        )}

        {shouldMountStudio && (
          <Suspense fallback={null}>
            <StudioAndListsController />
          </Suspense>
        )}

        {shouldMountDrawers && (
          <Suspense fallback={null}>
            <JackettDrawers
              onCopy={onCopy}
              onBulkCopyMagnets={onBulkCopyMagnets}
              onExportMagnetsTxt={onExportMagnetsTxt}
              indexerProfiles={indexerProfiles}
              savedSearches={savedSearches}
              qualityPreset={qualityPreset}
              onSelectQualityPreset={onSelectQualityPreset}
              studioResults={resultsRef.current}
              onImportBackup={handleImportBackup}
              onNotifyInfo={onNotifyInfo}
            />
          </Suspense>
        )}
      </>
    );
  }
);
