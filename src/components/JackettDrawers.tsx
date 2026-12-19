import { type RefObject, Suspense, lazy } from "react";

import type { HiddenReleaseEntry } from "@/hooks/useHiddenReleases";
import type { IndexerProfile } from "@/hooks/useIndexerProfiles";
import type { ReleaseRules } from "@/hooks/useReleaseRules";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import type { SavedTorrent } from "@/hooks/useSavedTorrents";
import type {
  DownloadSendResponse,
  DownloadTorrentActionType,
  DownloadTorrentItem,
} from "@/lib/api";
import type { JackettBackupPayload } from "@/lib/backupUtils";
import type { DownloadQueueTelemetry } from "@/lib/downloadQueueUtils";
import type {
  BatchSendOverride,
  DownloadRoutingContext,
  DownloadSendOverride,
} from "@/lib/downloadRouting";
import type { LiveStatusBadge } from "@/lib/downloadStatus";
import type {
  QualityProfile,
  QualityProfileWeights,
} from "@/lib/qualityProfiles";
import type { DownloadClientPrefs } from "@/lib/storageSanitizers";
import type { JackettSearchResult, QualityPresetId } from "@/types/search";

import type { StudioTab } from "./studio/QualityRulesStudioModal";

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

interface JackettDrawersProps {
  savedDrawerOpen: boolean;
  onCloseSavedDrawer: () => void;
  savedTorrents: SavedTorrent[];
  onRemoveSaved: (key: string) => void;
  onClearSaved: () => void;
  onUpdateSavedMeta?:
    | ((
        savedKey: string,
        meta: { collection?: string | undefined; tags?: string[] | undefined }
      ) => void)
    | undefined;
  onCopy: (type: "magnet" | "source", content: string) => void;
  onBulkCopyMagnets: (items: JackettSearchResult[]) => void;
  onExportMagnetsTxt: (items: JackettSearchResult[], filename?: string) => void;
  onSendToClient?:
    | ((
        result: JackettSearchResult,
        keyOverride?: string,
        sendOverride?: DownloadSendOverride
      ) => void)
    | undefined;
  onBulkSendToClient?:
    | ((
        results: JackettSearchResult[],
        batchOverride?: BatchSendOverride
      ) => Promise<DownloadSendResponse | null> | void)
    | undefined;
  activeClientName?: string | undefined;
  downloadRouting?: DownloadRoutingContext | undefined;
  downloadClientPrefs?: DownloadClientPrefs | undefined;
  sendingKeys?: Set<string> | undefined;
  sentKeys?: Set<string> | undefined;
  liveStatusByHash?: ReadonlyMap<string, DownloadTorrentItem> | undefined;
  liveBadgeByHash?: ReadonlyMap<string, LiveStatusBadge> | undefined;
  batchSending: boolean;
  savedRestoreEl: RefObject<HTMLElement | null> | HTMLElement | null;
  downloadsDrawerOpen: boolean;
  onCloseDownloadsDrawer: () => void;
  queueTorrents: DownloadTorrentItem[];
  queueTelemetry?: DownloadQueueTelemetry | undefined;
  queueAltSpeedPending?: boolean | undefined;
  queueLoading: boolean;
  queueError: string | null;
  queueActionPendingHashes: Set<string>;
  onRefreshQueue: () => void;
  onQueueAction: (
    infoHash: string,
    action: DownloadTorrentActionType,
    deleteFiles?: boolean
  ) => Promise<boolean>;
  onQueueBulkAction?:
    | ((
        hashes: string[],
        action: DownloadTorrentActionType,
        deleteFiles?: boolean
      ) => Promise<boolean>)
    | undefined;
  onToggleAltSpeed?: (() => void) | undefined;
  downloadsRestoreEl: RefObject<HTMLElement | null> | HTMLElement | null;
  backupModalOpen: boolean;
  onCloseBackupModal: () => void;
  indexerProfiles: IndexerProfile[];
  savedSearches: SavedSearchRecipe[];
  hiddenReleases?: HiddenReleaseEntry[] | undefined;
  qualityPreset: QualityPresetId;
  customQualityProfiles?: QualityProfile[] | undefined;
  allQualityProfiles?: QualityProfile[] | undefined;
  releaseRules?: ReleaseRules | undefined;
  bypassReleaseRules?: boolean | undefined;
  onToggleBypassReleaseRules?: (() => void) | undefined;
  onAddBlockedGroup?: ((group: string) => boolean) | undefined;
  onRemoveBlockedGroup?: ((group: string) => void) | undefined;
  onAddBlockedKeyword?: ((keyword: string) => boolean) | undefined;
  onRemoveBlockedKeyword?: ((keyword: string) => void) | undefined;
  onSelectQualityPreset?: ((id: QualityPresetId) => void) | undefined;
  onDuplicateQualityProfile?:
    | ((sourceId: QualityPresetId, label?: string) => QualityProfile | null)
    | undefined;
  onUpdateQualityProfile?:
    | ((
        id: string,
        patch: {
          label?: string;
          description?: string;
          weights?: QualityProfileWeights;
        }
      ) => void)
    | undefined;
  onDeleteQualityProfile?: ((id: string) => void) | undefined;
  onUnhideKeys?: ((keys: string[]) => void) | undefined;
  onClearAllHidden?: (() => void) | undefined;
  studioModalOpen?: boolean | undefined;
  studioInitialTab?: StudioTab | undefined;
  onCloseStudioModal?: (() => void) | undefined;
  studioResults?: JackettSearchResult[] | undefined;
  onImportBackup: (
    payload: JackettBackupPayload,
    mode: "merge" | "replace"
  ) => void;
  backupRestoreEl: RefObject<HTMLElement | null> | HTMLElement | null;
}

export function JackettDrawers({
  savedDrawerOpen,
  onCloseSavedDrawer,
  savedTorrents,
  onRemoveSaved,
  onClearSaved,
  onUpdateSavedMeta,
  onCopy,
  onBulkCopyMagnets,
  onExportMagnetsTxt,
  onSendToClient,
  onBulkSendToClient,
  activeClientName,
  downloadRouting,
  downloadClientPrefs,
  sendingKeys,
  sentKeys,
  liveStatusByHash,
  liveBadgeByHash,
  batchSending,
  savedRestoreEl,
  downloadsDrawerOpen,
  onCloseDownloadsDrawer,
  queueTorrents,
  queueTelemetry,
  queueAltSpeedPending,
  queueLoading,
  queueError,
  queueActionPendingHashes,
  onRefreshQueue,
  onQueueAction,
  onQueueBulkAction,
  onToggleAltSpeed,
  downloadsRestoreEl,
  backupModalOpen,
  onCloseBackupModal,
  indexerProfiles,
  savedSearches,
  hiddenReleases,
  qualityPreset,
  customQualityProfiles,
  allQualityProfiles,
  releaseRules,
  bypassReleaseRules = false,
  onToggleBypassReleaseRules,
  onAddBlockedGroup,
  onRemoveBlockedGroup,
  onAddBlockedKeyword,
  onRemoveBlockedKeyword,
  onSelectQualityPreset,
  onDuplicateQualityProfile,
  onUpdateQualityProfile,
  onDeleteQualityProfile,
  onUnhideKeys,
  onClearAllHidden,
  studioModalOpen = false,
  studioInitialTab = "profiles",
  onCloseStudioModal,
  studioResults = [],
  onImportBackup,
  backupRestoreEl,
}: JackettDrawersProps) {
  return (
    <>
      {savedDrawerOpen && (
        <Suspense fallback={null}>
          <SavedTorrentsDrawer
            open={savedDrawerOpen}
            onClose={onCloseSavedDrawer}
            savedTorrents={savedTorrents}
            onRemove={onRemoveSaved}
            onClearAll={onClearSaved}
            onUpdateMeta={onUpdateSavedMeta}
            onCopySingle={onCopy}
            onCopyAllMagnets={onBulkCopyMagnets}
            onExportTxt={onExportMagnetsTxt}
            onSendToClient={onSendToClient}
            onBulkSendToClient={onBulkSendToClient}
            activeClientName={activeClientName}
            downloadRouting={downloadRouting}
            sendingKeys={sendingKeys}
            sentKeys={sentKeys}
            liveStatusByHash={liveStatusByHash}
            liveBadgeByHash={liveBadgeByHash}
            batchSending={batchSending}
            restoreFocusTo={savedRestoreEl}
          />
        </Suspense>
      )}

      {downloadsDrawerOpen && (
        <Suspense fallback={null}>
          <DownloadsQueueDrawer
            open={downloadsDrawerOpen}
            onClose={onCloseDownloadsDrawer}
            clientName={activeClientName ?? "Download client"}
            torrents={queueTorrents}
            telemetry={queueTelemetry}
            altSpeedPending={queueAltSpeedPending}
            loading={queueLoading}
            error={queueError}
            actionPendingHashes={queueActionPendingHashes}
            onRefresh={onRefreshQueue}
            onAction={onQueueAction}
            onBulkAction={onQueueBulkAction}
            onToggleAltSpeed={onToggleAltSpeed}
            restoreFocusTo={downloadsRestoreEl}
          />
        </Suspense>
      )}

      {backupModalOpen && (
        <Suspense fallback={null}>
          <BackupModal
            open={backupModalOpen}
            onClose={onCloseBackupModal}
            indexerProfiles={indexerProfiles}
            savedSearches={savedSearches}
            savedTorrents={savedTorrents}
            hiddenReleases={hiddenReleases}
            customQualityProfiles={customQualityProfiles}
            releaseRules={releaseRules}
            downloadClientPrefs={downloadClientPrefs}
            qualityPreset={qualityPreset}
            onImport={onImportBackup}
            restoreFocusTo={backupRestoreEl}
          />
        </Suspense>
      )}

      {studioModalOpen &&
        onCloseStudioModal &&
        allQualityProfiles &&
        onSelectQualityPreset &&
        onDuplicateQualityProfile &&
        onUpdateQualityProfile &&
        onDeleteQualityProfile &&
        onToggleBypassReleaseRules &&
        onAddBlockedGroup &&
        onRemoveBlockedGroup &&
        onAddBlockedKeyword &&
        onRemoveBlockedKeyword &&
        onUnhideKeys &&
        onClearAllHidden && (
          <Suspense fallback={null}>
            <QualityRulesStudioModal
              open={studioModalOpen}
              initialTab={studioInitialTab}
              onClose={onCloseStudioModal}
              results={studioResults}
              allProfiles={allQualityProfiles}
              customProfileCount={customQualityProfiles?.length ?? 0}
              activeProfileId={qualityPreset}
              onSelectActiveProfile={onSelectQualityPreset}
              onDuplicateProfile={onDuplicateQualityProfile}
              onUpdateProfile={onUpdateQualityProfile}
              onDeleteProfile={onDeleteQualityProfile}
              blockedGroups={releaseRules?.blockedGroups ?? []}
              blockedKeywords={releaseRules?.blockedKeywords ?? []}
              bypassRules={bypassReleaseRules}
              onToggleBypassRules={onToggleBypassReleaseRules}
              onAddBlockedGroup={onAddBlockedGroup}
              onRemoveBlockedGroup={onRemoveBlockedGroup}
              onAddBlockedKeyword={onAddBlockedKeyword}
              onRemoveBlockedKeyword={onRemoveBlockedKeyword}
              hiddenReleases={hiddenReleases ?? []}
              onUnhideKeys={onUnhideKeys}
              onClearAllHidden={onClearAllHidden}
            />
          </Suspense>
        )}
    </>
  );
}
