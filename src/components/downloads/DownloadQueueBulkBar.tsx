import { useState } from "react";

import { Pause, Play, RefreshCcw, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { DownloadTorrentActionType } from "@/lib/api";

interface DownloadQueueBulkBarProps {
  selectedCount: number;
  clientName: string;
  disabled: boolean;
  onBulkAction: (
    action: DownloadTorrentActionType,
    deleteFiles?: boolean
  ) => Promise<boolean>;
  onClearSelection: () => void;
}

export function DownloadQueueBulkBar({
  selectedCount,
  clientName,
  disabled,
  onBulkAction,
  onClearSelection,
}: DownloadQueueBulkBarProps) {
  const [confirmingRemove, setConfirmingRemove] = useState(false);

  if (selectedCount === 0) return null;

  const handleConfirmRemove = async (deleteFiles: boolean) => {
    const ok = await onBulkAction("remove", deleteFiles);
    if (ok) {
      setConfirmingRemove(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="Bulk torrent actions"
      className="shrink-0 border-t border-border/70 bg-background/95 backdrop-blur px-4 py-3 space-y-2.5 shadow-lg"
    >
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
            onClick={() => setConfirmingRemove((v) => !v)}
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
            onClick={() => {
              setConfirmingRemove(false);
              onClearSelection();
            }}
            className="h-7 w-7 rounded-full"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {confirmingRemove && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-2.5 space-y-2">
          <p className="text-[11px] font-medium text-foreground">
            Remove {selectedCount} selected torrent
            {selectedCount === 1 ? "" : "s"} from {clientName}?
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={() => void handleConfirmRemove(false)}
              className="h-7 text-[11px] px-2.5"
            >
              Remove torrents only
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={disabled}
              onClick={() => void handleConfirmRemove(true)}
              className="h-7 text-[11px] px-2.5"
            >
              Delete torrents &amp; files
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setConfirmingRemove(false)}
              className="h-7 text-[11px] px-2"
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
