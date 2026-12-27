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
import type { JackettBackupPayload } from "@/lib/backupUtils";
import type { JackettSearchResult, QualityPresetId } from "@/types/search";

import {
  BackupModal,
  DownloadsQueueDrawer,
  QualityRulesStudioModal,
  SavedTorrentsDrawer,
} from "./jackettLazyChunks";

const EMPTY_SET = new Set<string>();
const EMPTY_ARR: never[] = [];
const EMPTY_OBJ: Record<string, never> = {};
const NOOP = () => {};
const NOOP_ASYNC = async () => {};
const NOOP_QUEUE_ACTION = async () => false;

type DownloadClientsState = NonNullable<
  ReturnType<typeof useDownloadClientsState>
>["downloadClientsState"];

function SavedTorrentsDrawerBridge({
  p,
  s,
  u,
}: {
  p: JackettDrawersProps;
  s: StudioAndListsSnapshot | null;
  u: NonNullable<ReturnType<typeof useStudioUi>>;
}) {
  const studioActions = useStudioActions();
  const clientsSlice = useDownloadClientsState();
  const badges = useDownloadBadges();
  const saved: Partial<StudioAndListsSnapshot["savedTorrentsState"]> =
    s?.savedTorrentsState ?? EMPTY_OBJ;
  const dc: Partial<DownloadClientsState> =
    clientsSlice?.downloadClientsState ?? EMPTY_OBJ;

  return (
    <SavedTorrentsDrawer
      open
      onClose={studioActions?.closeSavedDrawer ?? NOOP}
      savedTorrents={saved.savedTorrents ?? EMPTY_ARR}
      onRemove={saved.removeSaved ?? NOOP}
      onClearAll={saved.clearSaved ?? NOOP}
      onUpdateMeta={saved.updateSavedMeta}
      onCopySingle={p.onCopy}
      onCopyAllMagnets={p.onBulkCopyMagnets}
      onExportTxt={p.onExportMagnetsTxt}
      qualityPreset={p.qualityPreset}
      customQualityProfiles={s?.studio.qualityProfilesState.customProfiles}
      onSendToClient={dc.hasRemoteClient ? dc.sendSingle : undefined}
      onBulkSendToClient={dc.hasRemoteClient ? dc.sendBatch : undefined}
      activeClientName={dc.activeClient?.name}
      downloadRouting={clientsSlice?.downloadRouting}
      sendingKeys={dc.sendingKeys ?? EMPTY_SET}
      sentKeys={dc.sentKeys ?? EMPTY_SET}
      liveBadgeByHash={badges?.liveBadgeByHash}
      batchSending={dc.batchSending ?? false}
      restoreFocusTo={u.savedButtonRef}
    />
  );
}

function DownloadsQueueDrawerBridge({
  u,
}: {
  u: NonNullable<ReturnType<typeof useDownloadsUi>>;
}) {
  const clientsSlice = useDownloadClientsState();
  const downloadsActions = useDownloadsActions();
  const q: Partial<DownloadQueueSnapshot> =
    useDownloadQueueState() ?? EMPTY_OBJ;
  const dc: Partial<DownloadClientsState> =
    clientsSlice?.downloadClientsState ?? EMPTY_OBJ;

  return (
    <DownloadsQueueDrawer
      open
      onClose={downloadsActions?.closeDownloadsDrawer ?? NOOP}
      clientName={dc.activeClient?.name ?? "Download client"}
      activeClient={dc.activeClient ?? undefined}
      clients={dc.clients}
      selectedClientId={dc.selectedClientId}
      onSelectClient={dc.setSelectedClientId}
      torrents={q.torrents ?? EMPTY_ARR}
      telemetry={q.telemetry}
      altSpeedPending={q.altSpeedPending}
      loading={q.loading ?? false}
      error={q.error ?? null}
      actionPendingHashes={q.actionPendingHashes ?? EMPTY_SET}
      onRefresh={q.refresh ?? NOOP_ASYNC}
      onAction={q.performAction ?? NOOP_QUEUE_ACTION}
      onBulkAction={q.performBulkAction}
      onUpdateMetadata={q.updateMetadata}
      onToggleAltSpeed={q.toggleAltSpeed}
      restoreFocusTo={u.downloadsButtonRef}
    />
  );
}

function BackupModalBridge({
  p,
  s,
  u,
}: {
  p: JackettDrawersProps;
  s: StudioAndListsSnapshot | null;
  u: NonNullable<ReturnType<typeof useStudioUi>>;
}) {
  const studioActions = useStudioActions();
  const clientsSlice = useDownloadClientsState();

  return (
    <BackupModal
      open
      onClose={studioActions?.closeBackupModal ?? NOOP}
      indexerProfiles={p.indexerProfiles}
      savedSearches={p.savedSearches}
      savedTorrents={s?.savedTorrentsState.savedTorrents ?? EMPTY_ARR}
      hiddenReleases={s?.hiddenReleasesState.hiddenReleases ?? EMPTY_ARR}
      customQualityProfiles={s?.studio.qualityProfilesState.customProfiles}
      releaseRules={s?.studio.releaseRulesState.rules}
      downloadClientPrefs={
        clientsSlice?.downloadClientsState.downloadClientPrefs
      }
      qualityPreset={p.qualityPreset}
      onImport={p.onImportBackup}
      restoreFocusTo={u.backupButtonRef}
    />
  );
}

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

export const JackettDrawers = memo(function JackettDrawers(
  props: JackettDrawersProps
) {
  const studioSnapshot = useStudioSnapshot();
  const studioUi = useStudioUi();
  const downloadsUi = useDownloadsUi();
  const studio = studioSnapshot?.studio;
  const hiddenReleasesState = studioSnapshot?.hiddenReleasesState;
  const { onNotifyInfo } = props;

  const handleClearAllHidden = useCallback(() => {
    hiddenReleasesState?.clearHidden();
    onNotifyInfo("Cleared all hidden releases");
  }, [hiddenReleasesState, onNotifyInfo]);

  const qp = studio?.qualityProfilesState;
  const rr = studio?.releaseRulesState;

  return (
    <Suspense fallback={null}>
      {studioUi?.savedDrawerOpen && (
        <SavedTorrentsDrawerBridge p={props} s={studioSnapshot} u={studioUi} />
      )}
      {downloadsUi?.isDownloadsDrawerOpen && (
        <DownloadsQueueDrawerBridge u={downloadsUi} />
      )}
      {studioUi?.backupModalOpen && (
        <BackupModalBridge p={props} s={studioSnapshot} u={studioUi} />
      )}
      {studio?.studioModalOpen && hiddenReleasesState && qp && rr && (
        <QualityRulesStudioModal
          open
          initialTab={studio.studioInitialTab}
          onClose={studio.closeStudio}
          results={props.studioResults}
          allProfiles={qp.allProfiles}
          customProfileCount={qp.customProfiles.length}
          activeProfileId={props.qualityPreset}
          onSelectActiveProfile={props.onSelectQualityPreset}
          onDuplicateProfile={qp.duplicateProfile}
          onUpdateProfile={qp.updateProfile}
          onDeleteProfile={qp.deleteProfile}
          blockedGroups={rr.rules.blockedGroups}
          blockedKeywords={rr.rules.blockedKeywords}
          bypassRules={rr.bypassRules}
          onToggleBypassRules={rr.toggleBypassRules}
          onAddBlockedGroup={rr.addBlockedGroup}
          onRemoveBlockedGroup={rr.removeBlockedGroup}
          onAddBlockedKeyword={rr.addBlockedKeyword}
          onRemoveBlockedKeyword={rr.removeBlockedKeyword}
          hiddenReleases={hiddenReleasesState.hiddenReleases}
          onUnhideKeys={hiddenReleasesState.unhideKeys}
          onClearAllHidden={handleClearAllHidden}
        />
      )}
    </Suspense>
  );
});
