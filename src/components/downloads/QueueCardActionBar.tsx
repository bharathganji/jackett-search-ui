import { type RefObject, memo } from "react";

import {
  Activity,
  FileText,
  Loader2,
  Pause,
  Play,
  Radio,
  RefreshCcw,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { DownloadTorrentItem } from "@/lib/api";

export interface QueueCardActionBarProps {
  item: DownloadTorrentItem;
  hashKey: string;
  isPaused: boolean;
  isPending: boolean;
  isConfirmingRemove: boolean;
  showFiles: boolean;
  showDiagnostics: boolean;
  showOrganize: boolean;
  hasOrganize: boolean;
  confirmId: string;
  filesPanelId: string;
  diagnosticsPanelId: string;
  organizePanelId: string;
  organizeBtnRef: RefObject<HTMLButtonElement | null>;
  onTogglePauseResume: (infoHash: string, isPaused: boolean) => void;
  onRecheck?: ((infoHash: string) => void) | undefined;
  onReannounce?: ((infoHash: string) => Promise<boolean> | void) | undefined;
  onToggleFiles: () => void;
  onToggleDiagnostics: () => void;
  onToggleOrganize: () => void;
  onToggleConfirmRemove: (hashKey: string, isConfirming: boolean) => void;
  onRegisterRemoveButton: (
    hashKey: string,
    el: HTMLButtonElement | null
  ) => void;
}

function QueueCardDisclosureToggles({
  item,
  isPending,
  showFiles,
  showDiagnostics,
  showOrganize,
  hasOrganize,
  filesPanelId,
  diagnosticsPanelId,
  organizePanelId,
  organizeBtnRef,
  onToggleFiles,
  onToggleDiagnostics,
  onToggleOrganize,
}: Pick<
  QueueCardActionBarProps,
  | "item"
  | "isPending"
  | "showFiles"
  | "showDiagnostics"
  | "showOrganize"
  | "hasOrganize"
  | "filesPanelId"
  | "diagnosticsPanelId"
  | "organizePanelId"
  | "organizeBtnRef"
  | "onToggleFiles"
  | "onToggleDiagnostics"
  | "onToggleOrganize"
>) {
  return (
    <>
      <Button
        type="button"
        variant={showFiles ? "secondary" : "ghost"}
        size="minIcon"
        aria-label={`Manage files for ${item.name}`}
        aria-expanded={showFiles}
        aria-controls={showFiles ? filesPanelId : undefined}
        title="Files & priorities"
        onClick={onToggleFiles}
        className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
      >
        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant={showDiagnostics ? "secondary" : "ghost"}
        size="minIcon"
        aria-label={`Trackers and swarm for ${item.name}`}
        aria-expanded={showDiagnostics}
        aria-controls={showDiagnostics ? diagnosticsPanelId : undefined}
        title="Trackers & Swarm"
        onClick={onToggleDiagnostics}
        className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
      >
        <Activity className="h-3.5 w-3.5" aria-hidden="true" />
      </Button>
      {hasOrganize && (
        <Button
          ref={organizeBtnRef}
          type="button"
          variant={showOrganize ? "secondary" : "ghost"}
          size="minIcon"
          pending={isPending}
          aria-label={`Organize ${item.name}`}
          aria-expanded={showOrganize}
          aria-controls={showOrganize ? organizePanelId : undefined}
          title="Organize category, tags, location & priority"
          onClick={onToggleOrganize}
          className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      )}
    </>
  );
}

export const QueueCardActionBar = memo(function QueueCardActionBar(
  props: QueueCardActionBarProps
) {
  const {
    item,
    hashKey,
    isPaused,
    isPending,
    isConfirmingRemove,
    confirmId,
    onTogglePauseResume,
    onRecheck,
    onReannounce,
    onToggleConfirmRemove,
    onRegisterRemoveButton,
  } = props;
  return (
    <div className="flex items-center gap-0.5 shrink-0">
      <Button
        type="button"
        variant="ghost"
        size="minIcon"
        pending={isPending}
        aria-label={isPaused ? `Resume ${item.name}` : `Pause ${item.name}`}
        onClick={() => onTogglePauseResume(item.info_hash, isPaused)}
        className="h-7 w-7 rounded-full"
      >
        {isPending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : isPaused ? (
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Pause className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </Button>
      {onRecheck && (
        <Button
          type="button"
          variant="ghost"
          size="minIcon"
          pending={isPending}
          aria-label={`Recheck ${item.name}`}
          title="Force recheck"
          onClick={() => onRecheck(item.info_hash)}
          className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
        >
          <RefreshCcw className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      )}
      {onReannounce && (
        <Button
          type="button"
          variant="ghost"
          size="minIcon"
          pending={isPending}
          aria-label={`Reannounce ${item.name}`}
          title="Force reannounce to trackers"
          onClick={() => onReannounce(item.info_hash)}
          className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
        >
          <Radio className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      )}
      <QueueCardDisclosureToggles {...props} />
      <Button
        ref={(el) => onRegisterRemoveButton(hashKey, el)}
        type="button"
        variant="ghost"
        size="minIcon"
        pending={isPending}
        aria-label={`Remove ${item.name}`}
        aria-expanded={isConfirmingRemove}
        aria-controls={isConfirmingRemove ? confirmId : undefined}
        onClick={() => onToggleConfirmRemove(hashKey, isConfirmingRemove)}
        className="h-7 w-7 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
      </Button>
    </div>
  );
});
