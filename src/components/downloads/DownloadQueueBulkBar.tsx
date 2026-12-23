import { Suspense, lazy, useId, useRef, useState } from "react";

import {
  Pause,
  Play,
  Radio,
  RefreshCcw,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { LiveStatusRegion } from "@/components/ui/live-status-region";
import { useRestoreFocusOnClose } from "@/hooks/useFocusRestoration";
import type {
  DownloadClientInfo,
  DownloadTorrentActionType,
  DownloadTorrentMetadataRequest,
} from "@/lib/api";

import { InlineRemoveConfirm } from "./InlineRemoveConfirm";

const QueueOrganizePopover = lazy(() =>
  import("./QueueOrganizePopover").then((m) => ({
    default: m.QueueOrganizePopover,
  }))
);

export interface DownloadQueueBulkBarProps {
  selectedCount: number;
  selectedHashes?: string[] | undefined;
  clientName: string;
  client?: DownloadClientInfo | undefined;
  disabled: boolean;
  confirmingRemove: boolean;
  onToggleConfirmRemove: () => void;
  onCancelConfirmRemove: () => void;
  onBulkAction: (
    action: DownloadTorrentActionType,
    deleteFiles?: boolean
  ) => Promise<boolean>;
  onUpdateMetadata?:
    | ((
        payload: Omit<DownloadTorrentMetadataRequest, "client_id">
      ) => Promise<boolean>)
    | undefined;
  onClearSelection: () => void;
}

export function DownloadQueueBulkBar({
  selectedCount,
  selectedHashes = [],
  clientName,
  client,
  disabled,
  confirmingRemove,
  onToggleConfirmRemove,
  onCancelConfirmRemove,
  onBulkAction,
  onUpdateMetadata,
  onClearSelection,
}: DownloadQueueBulkBarProps) {
  const confirmId = useId();
  const organizeId = useId();
  const removeBtnRef = useRef<HTMLButtonElement>(null);
  const organizeBtnRef = useRef<HTMLButtonElement>(null);
  const [showOrganize, setShowOrganize] = useState(false);

  useRestoreFocusOnClose(showOrganize, organizeBtnRef);

  if (selectedCount === 0) return null;

  const handleConfirmRemove = async (deleteFiles: boolean) => {
    await onBulkAction("remove", deleteFiles);
  };

  return (
    <div
      role="region"
      aria-label="Bulk torrent actions"
      className="shrink-0 border-t border-border/70 bg-background/95 backdrop-blur px-4 py-3 space-y-2.5 shadow-lg"
    >
      <LiveStatusRegion
        srOnly
        message={`${selectedCount} ${selectedCount === 1 ? "torrent" : "torrents"} selected`}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground">
          {selectedCount} selected
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => void onBulkAction("pause")}
            className="h-7 px-2.5 text-[11px]"
          >
            <Pause className="h-3 w-3 mr-1" aria-hidden="true" />
            Pause
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => void onBulkAction("resume")}
            className="h-7 px-2.5 text-[11px]"
          >
            <Play className="h-3 w-3 mr-1" aria-hidden="true" />
            Resume
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => void onBulkAction("recheck")}
            className="h-7 px-2.5 text-[11px]"
          >
            <RefreshCcw className="h-3 w-3 mr-1" aria-hidden="true" />
            Recheck
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() => void onBulkAction("reannounce")}
            className="h-7 px-2.5 text-[11px]"
          >
            <Radio className="h-3 w-3 mr-1" aria-hidden="true" />
            Reannounce
          </Button>
          {onUpdateMetadata && selectedHashes.length > 0 && (
            <Button
              ref={organizeBtnRef}
              type="button"
              variant={showOrganize ? "secondary" : "outline"}
              size="sm"
              disabled={disabled}
              aria-expanded={showOrganize}
              aria-controls={showOrganize ? organizeId : undefined}
              onClick={() => setShowOrganize((v) => !v)}
              className="h-7 px-2.5 text-[11px]"
            >
              <SlidersHorizontal className="h-3 w-3 mr-1" aria-hidden="true" />
              Organize
            </Button>
          )}
          <Button
            ref={removeBtnRef}
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            aria-expanded={confirmingRemove}
            aria-controls={confirmingRemove ? confirmId : undefined}
            onClick={onToggleConfirmRemove}
            className="h-7 px-2.5 text-[11px] border-destructive/40 text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="h-3 w-3 mr-1" aria-hidden="true" />
            Remove
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Clear selection"
            onClick={onClearSelection}
            className="h-7 w-7 rounded-full"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {showOrganize && onUpdateMetadata && selectedHashes.length > 0 && (
        <Suspense
          fallback={
            <div className="rounded-lg border border-border/50 bg-secondary/20 px-3 py-2 text-[11px] text-muted-foreground">
              Loading...
            </div>
          }
        >
          <QueueOrganizePopover
            id={organizeId}
            client={client}
            hashes={selectedHashes}
            disabled={disabled}
            onUpdateMetadata={onUpdateMetadata}
            onPriorityAction={(action) => onBulkAction(action)}
            onClose={() => setShowOrganize(false)}
          />
        </Suspense>
      )}

      {confirmingRemove && (
        <InlineRemoveConfirm
          id={confirmId}
          prompt={`Remove ${selectedCount} selected torrent${
            selectedCount === 1 ? "" : "s"
          } from ${clientName}?`}
          removeOnlyLabel="Remove torrents only"
          deleteFilesLabel="Delete torrents & files"
          disabled={disabled}
          onRemoveOnly={() => void handleConfirmRemove(false)}
          onDeleteFiles={() => void handleConfirmRemove(true)}
          onCancel={() => {
            onCancelConfirmRemove();
            removeBtnRef.current?.focus();
          }}
        />
      )}
    </div>
  );
}
