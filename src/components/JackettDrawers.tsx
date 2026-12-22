import {
  type RefObject,
  Suspense,
  lazy,
  memo,
  useCallback,
  useMemo,
} from "react";

import type {
  DownloadClientsSnapshot,
  DownloadQueueSnapshot,
} from "@/components/lazy/DownloadsSubsystemController";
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
import type { DownloadRoutingContext } from "@/lib/downloadRouting";
import {
  type QualityProfile,
  resolveQualityProfile,
} from "@/lib/qualityProfiles";
import type { JackettSearchResult, QualityPresetId } from "@/types/search";

const SavedTorrentsDrawer = lazy(() =>
  import("./SavedTorrentsDrawer").then((m) => ({
    default: m.SavedTorrentsDrawer,
  }))
);
const DownloadsQueueDrawer = lazy(() =>
  import("./DownloadsQueueDrawer").then((m) => ({
    default: m.DownloadsQueueDrawer,
  }))
);
const BackupModal = lazy(() =>
  import("./BackupModal").then((m) => ({
    default: m.BackupModal,
  }))
);
const QualityRulesStudioModal = lazy(() =>
  import("./studio/QualityRulesStudioModal").then((m) => ({
    default: m.QualityRulesStudioModal,
  }))
);

const EMPTY_SET = new Set<string>();
const EMPTY_SAVED: SavedTorrent[] = [];
const NOOP = () => {};
const NOOP_QUEUE_ACTION = async () => false;

interface SavedDrawerBridgeProps {
  open: boolean;
  onClose: () => void;
  savedTorrents: SavedTorrent[];
  onRemove: (key: string) => void;
  onClearAll: () => void;
  onUpdateMeta?:
    | ((
        key: string,
        meta: { collection?: string | undefined; tags?: string[] | undefined }
      ) => void)
    | undefined;
  onCopySingle: (type: "magnet" | "source", content: string) => void;
  onCopyAllMagnets: (items: JackettSearchResult[]) => void;
  onExportTxt: (items: JackettSearchResult[], filename?: string) => void;
  onSendToClient: DownloadClientsSnapshot["sendSingle"] | undefined;
  onBulkSendToClient: DownloadClientsSnapshot["sendBatch"] | undefined;
  activeClientName: string | undefined;
  downloadRouting: DownloadRoutingContext | undefined;
  sendingKeys: Set<string>;
  sentKeys: Set<string>;
  batchSending: boolean;
  activeQualityProfile: QualityProfile;
  restoreFocusTo: RefObject<HTMLButtonElement | null> | null;
}

const SavedTorrentsDrawerBridge = memo(function SavedTorrentsDrawerBridge(
  props: SavedDrawerBridgeProps
) {
  const badges = useDownloadBadges();
  return (
    <Suspense fallback={null}>
      <SavedTorrentsDrawer
        {...props}
        liveBadgeByHash={badges?.liveBadgeByHash}
      />
    </Suspense>
  );
});

interface DownloadsQueueDrawerBridgeProps {
  open: boolean;
  onClose: () => void;
  clientName: string;
  activeClient: DownloadClientsSnapshot["activeClient"] | undefined;
  clients: DownloadClientsSnapshot["clients"] | undefined;
  selectedClientId: DownloadClientsSnapshot["selectedClientId"] | undefined;
  onSelectClient: DownloadClientsSnapshot["setSelectedClientId"] | undefined;
  restoreFocusTo: RefObject<HTMLButtonElement | null> | null;
}

const DownloadsQueueDrawerBridge = memo(function DownloadsQueueDrawerBridge({
  open,
  onClose,
  clientName,
  activeClient,
  clients,
  selectedClientId,
  onSelectClient,
  restoreFocusTo,
}: DownloadsQueueDrawerBridgeProps) {
  const queueState: DownloadQueueSnapshot | null = useDownloadQueueState();
  return (
    <Suspense fallback={null}>
      <DownloadsQueueDrawer
        open={open}
        onClose={onClose}
        clientName={clientName}
        activeClient={activeClient ?? undefined}
        clients={clients}
        selectedClientId={selectedClientId}
        onSelectClient={onSelectClient}
        torrents={queueState?.torrents ?? []}
        telemetry={queueState?.telemetry}
        altSpeedPending={queueState?.altSpeedPending}
        loading={queueState?.loading ?? false}
        error={queueState?.error ?? null}
        actionPendingHashes={queueState?.actionPendingHashes ?? EMPTY_SET}
        onRefresh={queueState?.refresh ?? NOOP}
        onAction={queueState?.performAction ?? NOOP_QUEUE_ACTION}
        onBulkAction={queueState?.performBulkAction}
        onUpdateMetadata={queueState?.updateMetadata}
        onToggleAltSpeed={queueState?.toggleAltSpeed}
        restoreFocusTo={restoreFocusTo}
      />
    </Suspense>
  );
});

export interface JackettDrawersProps {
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
  const studioActions = useStudioActions();
  const clientsSlice = useDownloadClientsState();
  const downloadsUi = useDownloadsUi();
  const downloadsActions = useDownloadsActions();

  const savedDrawerOpen = studioUi?.savedDrawerOpen ?? false;
  const backupModalOpen = studioUi?.backupModalOpen ?? false;
  const downloadsDrawerOpen = downloadsUi?.isDownloadsDrawerOpen ?? false;
  const studio = studioSnapshot?.studio;
  const studioModalOpen = studio?.studioModalOpen ?? false;

  const savedTorrentsState = studioSnapshot?.savedTorrentsState;
  const hiddenReleasesState = studioSnapshot?.hiddenReleasesState;
  const downloadClientsState = clientsSlice?.downloadClientsState;

  const sendSingle = downloadClientsState?.hasRemoteClient
    ? downloadClientsState.sendSingle
    : undefined;
  const sendBatch = downloadClientsState?.hasRemoteClient
    ? downloadClientsState.sendBatch
    : undefined;

  const activeQualityProfile = useMemo(
    () =>
      resolveQualityProfile(
        qualityPreset,
        studio?.qualityProfilesState.customProfiles
      ),
    [qualityPreset, studio?.qualityProfilesState.customProfiles]
  );

  const handleClearAllHidden = useCallback(() => {
    hiddenReleasesState?.clearHidden();
    onNotifyInfo("Cleared all hidden releases");
  }, [hiddenReleasesState, onNotifyInfo]);

  return (
    <>
      {savedDrawerOpen && (
        <SavedTorrentsDrawerBridge
          open={savedDrawerOpen}
          onClose={studioActions?.closeSavedDrawer ?? NOOP}
          savedTorrents={savedTorrentsState?.savedTorrents ?? EMPTY_SAVED}
          onRemove={savedTorrentsState?.removeSaved ?? NOOP}
          onClearAll={savedTorrentsState?.clearSaved ?? NOOP}
          onUpdateMeta={savedTorrentsState?.updateSavedMeta}
          onCopySingle={onCopy}
          onCopyAllMagnets={onBulkCopyMagnets}
          onExportTxt={onExportMagnetsTxt}
          onSendToClient={sendSingle}
          onBulkSendToClient={sendBatch}
          activeClientName={downloadClientsState?.activeClient?.name}
          downloadRouting={clientsSlice?.downloadRouting}
          sendingKeys={downloadClientsState?.sendingKeys ?? EMPTY_SET}
          sentKeys={downloadClientsState?.sentKeys ?? EMPTY_SET}
          batchSending={downloadClientsState?.batchSending ?? false}
          activeQualityProfile={activeQualityProfile}
          restoreFocusTo={studioUi?.savedButtonRef ?? null}
        />
      )}

      {downloadsDrawerOpen && (
        <DownloadsQueueDrawerBridge
          open={downloadsDrawerOpen}
          onClose={downloadsActions?.closeDownloadsDrawer ?? NOOP}
          clientName={
            downloadClientsState?.activeClient?.name ?? "Download client"
          }
          activeClient={downloadClientsState?.activeClient ?? undefined}
          clients={downloadClientsState?.clients}
          selectedClientId={downloadClientsState?.selectedClientId}
          onSelectClient={downloadClientsState?.setSelectedClientId}
          restoreFocusTo={downloadsUi?.downloadsButtonRef ?? null}
        />
      )}

      {backupModalOpen && (
        <Suspense fallback={null}>
          <BackupModal
            open={backupModalOpen}
            onClose={studioActions?.closeBackupModal ?? NOOP}
            indexerProfiles={indexerProfiles}
            savedSearches={savedSearches}
            savedTorrents={savedTorrentsState?.savedTorrents ?? []}
            hiddenReleases={hiddenReleasesState?.hiddenReleases ?? []}
            customQualityProfiles={studio?.qualityProfilesState.customProfiles}
            releaseRules={studio?.releaseRulesState.rules}
            downloadClientPrefs={downloadClientsState?.downloadClientPrefs}
            qualityPreset={qualityPreset}
            onImport={onImportBackup}
            restoreFocusTo={studioUi?.backupButtonRef ?? null}
          />
        </Suspense>
      )}

      {studioModalOpen && studio && hiddenReleasesState && (
        <Suspense fallback={null}>
          <QualityRulesStudioModal
            open={studioModalOpen}
            initialTab={studio.studioInitialTab}
            onClose={studio.closeStudio}
            results={studioResults}
            allProfiles={studio.qualityProfilesState.allProfiles}
            customProfileCount={
              studio.qualityProfilesState.customProfiles.length
            }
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
            onRemoveBlockedKeyword={
              studio.releaseRulesState.removeBlockedKeyword
            }
            hiddenReleases={hiddenReleasesState.hiddenReleases}
            onUnhideKeys={hiddenReleasesState.unhideKeys}
            onClearAllHidden={handleClearAllHidden}
          />
        </Suspense>
      )}
    </>
  );
});
