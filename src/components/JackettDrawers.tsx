import { Suspense, memo, useCallback } from "react";

import type { DownloadQueueSnapshot } from "@/components/lazy/DownloadsSubsystemController";
import type { StudioAndListsSnapshot } from "@/components/lazy/StudioAndListsController";
import {
  useDownloadBadges,
  useDownloadClientsState,
  useDownloadQueueState,
  useDownloadsActions,
  useDownloadsUi,
} from "@/contexts/DownloadsContext";
import {
  useStudioActions,
  useStudioSnapshot,
  useStudioUi,
} from "@/contexts/StudioContext";
import type { IndexerProfile } from "@/hooks/useIndexerProfiles";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import type { SavedTorrent } from "@/hooks/useSavedTorrents";
import type { JackettBackupPayload } from "@/lib/backupUtils";
import type { JackettSearchResult, QualityPresetId } from "@/types/search";

import {
  BackupModal,
  DownloadsQueueDrawer,
  QualityRulesStudioModal,
  SavedTorrentsDrawer,
} from "./jackettLazyChunks";

const EMPTY_SET = new Set<string>();
const EMPTY_SAVED: SavedTorrent[] = [];
const NOOP = () => {};
const NOOP_QUEUE_ACTION = async () => false;

interface SavedDrawerBridgeProps {
  open: boolean;
  onCopy: (type: "magnet" | "source", content: string) => void;
  onBulkCopyMagnets: (items: JackettSearchResult[]) => void;
  onExportMagnetsTxt: (items: JackettSearchResult[], filename?: string) => void;
  qualityPreset: QualityPresetId;
}

function getSavedStudioProps(
  studioSnapshot: ReturnType<typeof useStudioSnapshot>,
  studioActions: ReturnType<typeof useStudioActions>,
  studioUi: ReturnType<typeof useStudioUi>
) {
  const saved = studioSnapshot?.savedTorrentsState;
  return {
    onClose: studioActions?.closeSavedDrawer ?? NOOP,
    savedTorrents: saved?.savedTorrents ?? EMPTY_SAVED,
    onRemove: saved?.removeSaved ?? NOOP,
    onClearAll: saved?.clearSaved ?? NOOP,
    onUpdateMeta: saved?.updateSavedMeta,
    customQualityProfiles:
      studioSnapshot?.studio.qualityProfilesState.customProfiles,
    restoreFocusTo: studioUi?.savedButtonRef ?? null,
  };
}

function getSavedClientProps(
  clientsSlice: ReturnType<typeof useDownloadClientsState>
) {
  const dc = clientsSlice?.downloadClientsState;
  const hasRemote = Boolean(dc?.hasRemoteClient);
  return {
    onSendToClient: hasRemote ? dc?.sendSingle : undefined,
    onBulkSendToClient: hasRemote ? dc?.sendBatch : undefined,
    activeClientName: dc?.activeClient?.name,
    downloadRouting: clientsSlice?.downloadRouting,
    sendingKeys: dc?.sendingKeys ?? EMPTY_SET,
    sentKeys: dc?.sentKeys ?? EMPTY_SET,
    batchSending: dc?.batchSending ?? false,
  };
}

const SavedTorrentsDrawerBridge = memo(function SavedTorrentsDrawerBridge({
  open,
  onCopy,
  onBulkCopyMagnets,
  onExportMagnetsTxt,
  qualityPreset,
}: SavedDrawerBridgeProps) {
  const studioSnapshot = useStudioSnapshot();
  const studioUi = useStudioUi();
  const studioActions = useStudioActions();
  const clientsSlice = useDownloadClientsState();
  const badges = useDownloadBadges();

  return (
    <Suspense fallback={null}>
      <SavedTorrentsDrawer
        open={open}
        onCopySingle={onCopy}
        onCopyAllMagnets={onBulkCopyMagnets}
        onExportTxt={onExportMagnetsTxt}
        qualityPreset={qualityPreset}
        liveBadgeByHash={badges?.liveBadgeByHash}
        {...getSavedStudioProps(studioSnapshot, studioActions, studioUi)}
        {...getSavedClientProps(clientsSlice)}
      />
    </Suspense>
  );
});

function getDownloadsClientProps(
  clientsSlice: ReturnType<typeof useDownloadClientsState>,
  downloadsUi: ReturnType<typeof useDownloadsUi>,
  downloadsActions: ReturnType<typeof useDownloadsActions>
) {
  const dc = clientsSlice?.downloadClientsState;
  return {
    onClose: downloadsActions?.closeDownloadsDrawer ?? NOOP,
    clientName: dc?.activeClient?.name ?? "Download client",
    activeClient: dc?.activeClient ?? undefined,
    clients: dc?.clients,
    selectedClientId: dc?.selectedClientId,
    onSelectClient: dc?.setSelectedClientId,
    restoreFocusTo: downloadsUi?.downloadsButtonRef ?? null,
  };
}

function getDownloadsQueueProps(queueState: DownloadQueueSnapshot | null) {
  return {
    torrents: queueState?.torrents ?? [],
    telemetry: queueState?.telemetry,
    altSpeedPending: queueState?.altSpeedPending,
    loading: queueState?.loading ?? false,
    error: queueState?.error ?? null,
    actionPendingHashes: queueState?.actionPendingHashes ?? EMPTY_SET,
    onRefresh: queueState?.refresh ?? NOOP,
    onAction: queueState?.performAction ?? NOOP_QUEUE_ACTION,
    onBulkAction: queueState?.performBulkAction,
    onUpdateMetadata: queueState?.updateMetadata,
    onToggleAltSpeed: queueState?.toggleAltSpeed,
  };
}

const DownloadsQueueDrawerBridge = memo(function DownloadsQueueDrawerBridge({
  open,
}: {
  open: boolean;
}) {
  const clientsSlice = useDownloadClientsState();
  const downloadsUi = useDownloadsUi();
  const downloadsActions = useDownloadsActions();
  const queueState: DownloadQueueSnapshot | null = useDownloadQueueState();

  return (
    <Suspense fallback={null}>
      <DownloadsQueueDrawer
        open={open}
        {...getDownloadsClientProps(
          clientsSlice,
          downloadsUi,
          downloadsActions
        )}
        {...getDownloadsQueueProps(queueState)}
      />
    </Suspense>
  );
});

interface BackupModalBridgeProps {
  open: boolean;
  indexerProfiles: IndexerProfile[];
  savedSearches: SavedSearchRecipe[];
  qualityPreset: QualityPresetId;
  onImportBackup: (
    payload: JackettBackupPayload,
    mode: "merge" | "replace"
  ) => void;
}

const BackupModalBridge = memo(function BackupModalBridge({
  open,
  indexerProfiles,
  savedSearches,
  qualityPreset,
  onImportBackup,
}: BackupModalBridgeProps) {
  const studioSnapshot = useStudioSnapshot();
  const studioUi = useStudioUi();
  const studioActions = useStudioActions();
  const clientsSlice = useDownloadClientsState();

  return (
    <Suspense fallback={null}>
      <BackupModal
        open={open}
        onClose={studioActions?.closeBackupModal ?? NOOP}
        indexerProfiles={indexerProfiles}
        savedSearches={savedSearches}
        savedTorrents={studioSnapshot?.savedTorrentsState.savedTorrents ?? []}
        hiddenReleases={
          studioSnapshot?.hiddenReleasesState.hiddenReleases ?? []
        }
        customQualityProfiles={
          studioSnapshot?.studio.qualityProfilesState.customProfiles
        }
        releaseRules={studioSnapshot?.studio.releaseRulesState.rules}
        downloadClientPrefs={
          clientsSlice?.downloadClientsState.downloadClientPrefs
        }
        qualityPreset={qualityPreset}
        onImport={onImportBackup}
        restoreFocusTo={studioUi?.backupButtonRef ?? null}
      />
    </Suspense>
  );
});

interface QualityRulesStudioModalBridgeProps {
  studio: StudioAndListsSnapshot["studio"];
  hiddenReleasesState: StudioAndListsSnapshot["hiddenReleasesState"];
  studioResults: JackettSearchResult[];
  qualityPreset: QualityPresetId;
  onSelectQualityPreset: (id: QualityPresetId) => void;
  onClearAllHidden: () => void;
}

const QualityRulesStudioModalBridge = memo(
  function QualityRulesStudioModalBridge({
    studio,
    hiddenReleasesState,
    studioResults,
    qualityPreset,
    onSelectQualityPreset,
    onClearAllHidden,
  }: QualityRulesStudioModalBridgeProps) {
    return (
      <Suspense fallback={null}>
        <QualityRulesStudioModal
          open={studio.studioModalOpen}
          initialTab={studio.studioInitialTab}
          onClose={studio.closeStudio}
          results={studioResults}
          allProfiles={studio.qualityProfilesState.allProfiles}
          customProfileCount={studio.qualityProfilesState.customProfiles.length}
          activeProfileId={qualityPreset}
          onSelectActiveProfile={onSelectQualityPreset}
          onDuplicateProfile={studio.qualityProfilesState.duplicateProfile}
          onUpdateProfile={studio.qualityProfilesState.updateProfile}
          onDeleteProfile={studio.qualityProfilesState.deleteProfile}
          blockedGroups={studio.releaseRulesState.rules.blockedGroups}
          blockedKeywords={studio.releaseRulesState.rules.blockedKeywords}
          bypassRules={studio.releaseRulesState.bypassRules}
          onToggleBypassRules={studio.releaseRulesState.toggleBypassRules}
          onAddBlockedGroup={studio.releaseRulesState.addBlockedGroup}
          onRemoveBlockedGroup={studio.releaseRulesState.removeBlockedGroup}
          onAddBlockedKeyword={studio.releaseRulesState.addBlockedKeyword}
          onRemoveBlockedKeyword={studio.releaseRulesState.removeBlockedKeyword}
          hiddenReleases={hiddenReleasesState.hiddenReleases}
          onUnhideKeys={hiddenReleasesState.unhideKeys}
          onClearAllHidden={onClearAllHidden}
        />
      </Suspense>
    );
  }
);

interface JackettDrawersProps {
  onCopy: (type: "magnet" | "source", content: string) => void;
  onBulkCopyMagnets: (items: JackettSearchResult[]) => void;
  onExportMagnetsTxt: (items: JackettSearchResult[], filename?: string) => void;
  indexerProfiles: IndexerProfile[];
  savedSearches: SavedSearchRecipe[];
  qualityPreset: QualityPresetId;
  onSelectQualityPreset: (id: QualityPresetId) => void;
  studioResults: JackettSearchResult[];
  onImportBackup: (
    payload: JackettBackupPayload,
    mode: "merge" | "replace"
  ) => void;
  onNotifyInfo: (msg: string) => void;
}

export const JackettDrawers = memo(function JackettDrawers({
  onCopy,
  onBulkCopyMagnets,
  onExportMagnetsTxt,
  indexerProfiles,
  savedSearches,
  qualityPreset,
  onSelectQualityPreset,
  studioResults,
  onImportBackup,
  onNotifyInfo,
}: JackettDrawersProps) {
  const studioSnapshot = useStudioSnapshot();
  const studioUi = useStudioUi();
  const downloadsUi = useDownloadsUi();

  const savedDrawerOpen = studioUi?.savedDrawerOpen ?? false;
  const backupModalOpen = studioUi?.backupModalOpen ?? false;
  const downloadsDrawerOpen = downloadsUi?.isDownloadsDrawerOpen ?? false;
  const studio = studioSnapshot?.studio;
  const hiddenReleasesState = studioSnapshot?.hiddenReleasesState;
  const studioModalOpen = studio?.studioModalOpen ?? false;

  const handleClearAllHidden = useCallback(() => {
    hiddenReleasesState?.clearHidden();
    onNotifyInfo("Cleared all hidden releases");
  }, [hiddenReleasesState, onNotifyInfo]);

  return (
    <>
      {savedDrawerOpen && (
        <SavedTorrentsDrawerBridge
          open={savedDrawerOpen}
          onCopy={onCopy}
          onBulkCopyMagnets={onBulkCopyMagnets}
          onExportMagnetsTxt={onExportMagnetsTxt}
          qualityPreset={qualityPreset}
        />
      )}

      {downloadsDrawerOpen && (
        <DownloadsQueueDrawerBridge open={downloadsDrawerOpen} />
      )}

      {backupModalOpen && (
        <BackupModalBridge
          open={backupModalOpen}
          indexerProfiles={indexerProfiles}
          savedSearches={savedSearches}
          qualityPreset={qualityPreset}
          onImportBackup={onImportBackup}
        />
      )}

      {studioModalOpen && studio && hiddenReleasesState && (
        <QualityRulesStudioModalBridge
          studio={studio}
          hiddenReleasesState={hiddenReleasesState}
          studioResults={studioResults}
          qualityPreset={qualityPreset}
          onSelectQualityPreset={onSelectQualityPreset}
          onClearAllHidden={handleClearAllHidden}
        />
      )}
    </>
  );
});
