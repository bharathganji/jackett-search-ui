import { lazy, memo } from "react";

import { LazyDisclosurePanel } from "@/components/ui/lazy-disclosure-panel";
import type {
  DownloadClientInfo,
  DownloadTorrentActionType,
  DownloadTorrentItem,
  DownloadTorrentMetadataRequest,
} from "@/lib/api";

import { InlineRemoveConfirm } from "./InlineRemoveConfirm";

const QueueOrganizePopover = lazy(() =>
  import("./QueueOrganizePopover").then((m) => ({
    default: m.QueueOrganizePopover,
  }))
);
const QueueTorrentDiagnosticsPanel = lazy(() =>
  import("./QueueTorrentDiagnosticsPanel").then((m) => ({
    default: m.QueueTorrentDiagnosticsPanel,
  }))
);
const QueueTorrentFilesPanel = lazy(() =>
  import("./QueueTorrentFilesPanel").then((m) => ({
    default: m.QueueTorrentFilesPanel,
  }))
);

export interface QueueCardDisclosurePanelsProps {
  item: DownloadTorrentItem;
  index: number;
  hashKey: string;
  clientName: string;
  client?: DownloadClientInfo | undefined;
  isPending: boolean;
  isConfirmingRemove: boolean;
  showFiles: boolean;
  showDiagnostics: boolean;
  showOrganize: boolean;
  confirmId: string;
  filesPanelId: string;
  diagnosticsPanelId: string;
  organizePanelId: string;
  onRefreshQueue?: (() => void) | undefined;
  onReannounce?: ((infoHash: string) => Promise<boolean> | void) | undefined;
  onPriorityAction?:
    | ((
        infoHash: string,
        action: Extract<
          DownloadTorrentActionType,
          "top_prio" | "toggle_sequential" | "toggle_first_last_prio"
        >
      ) => Promise<boolean> | void)
    | undefined;
  onUpdateMetadata?:
    | ((
        payload: Omit<DownloadTorrentMetadataRequest, "client_id">
      ) => Promise<boolean>)
    | undefined;
  onCloseOrganize: () => void;
  onConfirmRemove: (
    infoHash: string,
    hashKey: string,
    deleteFiles: boolean,
    index: number
  ) => void;
  onCancelRemove: (hashKey: string) => void;
}

export const QueueCardDisclosurePanels = memo(
  function QueueCardDisclosurePanels({
    item,
    index,
    hashKey,
    clientName,
    client,
    isPending,
    isConfirmingRemove,
    showFiles,
    showDiagnostics,
    showOrganize,
    confirmId,
    filesPanelId,
    diagnosticsPanelId,
    organizePanelId,
    onRefreshQueue,
    onReannounce,
    onPriorityAction,
    onUpdateMetadata,
    onCloseOrganize,
    onConfirmRemove,
    onCancelRemove,
  }: QueueCardDisclosurePanelsProps) {
    return (
      <>
        {showFiles && (
          <LazyDisclosurePanel panelId={filesPanelId}>
            <QueueTorrentFilesPanel
              infoHash={item.info_hash}
              clientId={client?.id}
              onAfterUpdate={onRefreshQueue}
            />
          </LazyDisclosurePanel>
        )}

        {showDiagnostics && (
          <LazyDisclosurePanel panelId={diagnosticsPanelId}>
            <QueueTorrentDiagnosticsPanel
              infoHash={item.info_hash}
              clientId={client?.id}
              onReannounce={onReannounce}
            />
          </LazyDisclosurePanel>
        )}

        {showOrganize && onUpdateMetadata && (
          <LazyDisclosurePanel panelId={organizePanelId}>
            <QueueOrganizePopover
              client={client}
              hashes={[item.info_hash]}
              initialCategory={item.category}
              initialTags={item.tags}
              initialSavePath={item.save_path}
              initialSequential={item.sequential_download}
              initialFirstLastPiecePrio={item.first_last_piece_prio}
              initialRatioLimit={item.ratio_limit}
              initialSeedingTimeLimit={item.seeding_time_limit}
              initialDownloadLimit={item.download_limit}
              initialUploadLimit={item.upload_limit}
              disabled={isPending}
              onUpdateMetadata={onUpdateMetadata}
              onPriorityAction={
                onPriorityAction
                  ? (action) => onPriorityAction(item.info_hash, action)
                  : undefined
              }
              onClose={onCloseOrganize}
            />
          </LazyDisclosurePanel>
        )}

        {isConfirmingRemove && (
          <InlineRemoveConfirm
            id={confirmId}
            prompt={`Remove this torrent from ${clientName}?`}
            removeOnlyLabel="Remove torrent only"
            deleteFilesLabel="Delete torrent & files"
            disabled={isPending}
            onRemoveOnly={() =>
              onConfirmRemove(item.info_hash, hashKey, false, index)
            }
            onDeleteFiles={() =>
              onConfirmRemove(item.info_hash, hashKey, true, index)
            }
            onCancel={() => onCancelRemove(hashKey)}
          />
        )}
      </>
    );
  }
);
