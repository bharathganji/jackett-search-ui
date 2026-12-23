import { Suspense, lazy, memo, useId, useRef, useState } from "react";

import {
  Activity,
  AlertTriangle,
  FileText,
  FolderOpen,
  Loader2,
  Pause,
  Play,
  Radio,
  RefreshCcw,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/error-banner";
import { SelectionCheckbox } from "@/components/ui/selection-checkbox";
import { useRestoreFocusOnClose } from "@/hooks/useFocusRestoration";
import type {
  DownloadClientInfo,
  DownloadTorrentActionType,
  DownloadTorrentItem,
  DownloadTorrentMetadataRequest,
} from "@/lib/api";
import { formatEta, formatTransferSpeed } from "@/lib/downloadQueueUtils";
import { convertSizeToGB } from "@/lib/formatSize";

import { InlineRemoveConfirm } from "./InlineRemoveConfirm";
import { QueueCardBadges } from "./QueueCardBadges";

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

const SUBPANEL_LOADING_FALLBACK = (
  <div className="rounded-lg border border-border/50 bg-secondary/20 px-3 py-2 text-[11px] text-muted-foreground">
    Loading...
  </div>
);

export interface DownloadQueueCardProps {
  item: DownloadTorrentItem;
  index: number;
  clientName: string;
  client?: DownloadClientInfo | undefined;
  isPending: boolean;
  isConfirmingRemove: boolean;
  isSelected?: boolean | undefined;
  onToggleSelect?: ((infoHash: string) => void) | undefined;
  onTogglePauseResume: (infoHash: string, isPaused: boolean) => void;
  onRecheck?: ((infoHash: string) => void) | undefined;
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
  onRefreshQueue?: (() => void) | undefined;
  onToggleConfirmRemove: (hashKey: string, isConfirming: boolean) => void;
  onConfirmRemove: (
    infoHash: string,
    hashKey: string,
    deleteFiles: boolean,
    index: number
  ) => void;
  onCancelRemove: (hashKey: string) => void;
  onRegisterRemoveButton: (
    hashKey: string,
    el: HTMLButtonElement | null
  ) => void;
}

export const DownloadQueueCard = memo(function DownloadQueueCard({
  item,
  index,
  clientName,
  client,
  isPending,
  isConfirmingRemove,
  isSelected = false,
  onToggleSelect,
  onTogglePauseResume,
  onRecheck,
  onReannounce,
  onPriorityAction,
  onUpdateMetadata,
  onRefreshQueue,
  onToggleConfirmRemove,
  onConfirmRemove,
  onCancelRemove,
  onRegisterRemoveButton,
}: DownloadQueueCardProps) {
  const confirmId = useId();
  const filesPanelId = useId();
  const diagnosticsPanelId = useId();
  const organizePanelId = useId();
  const [showFiles, setShowFiles] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [showOrganize, setShowOrganize] = useState(false);
  const organizeBtnRef = useRef<HTMLButtonElement>(null);
  useRestoreFocusOnClose(showOrganize, organizeBtnRef);
  const hashKey = item.info_hash.toLowerCase();
  const pct = Math.min(100, Math.max(0, Math.round(item.progress * 100)));
  const eta = formatEta(item.eta);
  const isPaused = item.state === "paused";

  return (
    <div className="pb-3">
      <div
        className={`rounded-xl border p-3.5 space-y-2.5 transition-colors ${
          isSelected
            ? "border-primary/60 bg-primary/5"
            : "border-border/70 bg-card/80"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0 flex-1">
            {onToggleSelect && (
              <SelectionCheckbox
                checked={isSelected}
                onChange={() => onToggleSelect(item.info_hash)}
                ariaLabel={`Select ${item.name}`}
                className="-ml-1 -mt-0.5 shrink-0"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-foreground break-words leading-snug">
                {item.name}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[11px] text-muted-foreground">
                <Badge
                  as="span"
                  variant={
                    item.state === "seeding"
                      ? "successSoft"
                      : item.state === "error"
                        ? "warningSoft"
                        : "info"
                  }
                  className="text-[10px] capitalize px-1.5 py-0"
                >
                  {item.state}
                </Badge>
                {item.size > 0 && (
                  <span className="font-mono tabular-nums">
                    {convertSizeToGB(item.size)}
                  </span>
                )}
                {item.download_speed > 0 && (
                  <span className="font-mono tabular-nums text-primary">
                    ↓ {formatTransferSpeed(item.download_speed)}
                  </span>
                )}
                {item.upload_speed > 0 && (
                  <span className="font-mono tabular-nums text-badge-success">
                    ↑ {formatTransferSpeed(item.upload_speed)}
                  </span>
                )}
                {eta && (
                  <span className="font-mono tabular-nums">ETA {eta}</span>
                )}
                {typeof item.ratio === "number" &&
                  Number.isFinite(item.ratio) && (
                    <span className="font-mono tabular-nums">
                      Ratio {item.ratio.toFixed(2)}
                    </span>
                  )}
                {(typeof item.num_seeds === "number" ||
                  typeof item.num_leechs === "number") && (
                  <span
                    className="font-mono tabular-nums"
                    title="Connected seeds / leechers"
                  >
                    S:{item.num_seeds ?? 0} L:{item.num_leechs ?? 0}
                  </span>
                )}
                {item.category && (
                  <span className="rounded bg-secondary px-1.5 py-0 text-[10px]">
                    {item.category}
                  </span>
                )}
                <QueueCardBadges item={item} />
              </div>
              {item.save_path && (
                <p
                  className="mt-1 flex items-center gap-1 text-[10px] font-mono text-muted-foreground/90 truncate"
                  title={item.save_path}
                >
                  <FolderOpen
                    className="h-3 w-3 shrink-0 opacity-75"
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.save_path}</span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="minIcon"
              disabled={isPending}
              aria-label={
                isPaused ? `Resume ${item.name}` : `Pause ${item.name}`
              }
              onClick={() => onTogglePauseResume(item.info_hash, isPaused)}
              className="h-7 w-7 rounded-full"
            >
              {isPending ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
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
                disabled={isPending}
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
                disabled={isPending}
                aria-label={`Reannounce ${item.name}`}
                title="Force reannounce to trackers"
                onClick={() => onReannounce(item.info_hash)}
                className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
              >
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            )}
            <Button
              type="button"
              variant={showFiles ? "secondary" : "ghost"}
              size="minIcon"
              aria-label={`Manage files for ${item.name}`}
              aria-expanded={showFiles}
              aria-controls={showFiles ? filesPanelId : undefined}
              title="Files & priorities"
              onClick={() => {
                setShowFiles((v) => !v);
                setShowDiagnostics(false);
                setShowOrganize(false);
              }}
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
              onClick={() => {
                setShowDiagnostics((v) => !v);
                setShowFiles(false);
                setShowOrganize(false);
              }}
              className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
            >
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            {onUpdateMetadata && (
              <Button
                ref={organizeBtnRef}
                type="button"
                variant={showOrganize ? "secondary" : "ghost"}
                size="minIcon"
                disabled={isPending}
                aria-label={`Organize ${item.name}`}
                aria-expanded={showOrganize}
                aria-controls={showOrganize ? organizePanelId : undefined}
                title="Organize category, tags, location & priority"
                onClick={() => {
                  setShowOrganize((v) => !v);
                  setShowFiles(false);
                  setShowDiagnostics(false);
                }}
                className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            )}
            <Button
              ref={(el) => onRegisterRemoveButton(hashKey, el)}
              type="button"
              variant="ghost"
              size="minIcon"
              disabled={isPending}
              aria-label={`Remove ${item.name}`}
              aria-expanded={isConfirmingRemove}
              aria-controls={isConfirmingRemove ? confirmId : undefined}
              onClick={() => onToggleConfirmRemove(hashKey, isConfirmingRemove)}
              className="h-7 w-7 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {item.error_message && (
          <ErrorBanner
            announceMode="visual-only"
            icon={
              <AlertTriangle
                className="h-3.5 w-3.5 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            }
            className="border-destructive/30 py-1.5"
          >
            <span className="sr-only">Error: </span>
            {item.error_message}
          </ErrorBanner>
        )}

        {/* Progress bar */}
        <div className="space-y-1">
          <div
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${item.name} progress`}
            className="h-1.5 w-full rounded-full bg-secondary overflow-hidden"
          >
            <div
              className={`h-full rounded-full transition-all ${
                item.state === "seeding"
                  ? "bg-badge-success"
                  : item.state === "paused"
                    ? "bg-progress-paused"
                    : "bg-primary"
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] text-muted-foreground font-mono tabular-nums">
            <span>{pct}%</span>
            {item.tags.length > 0 && (
              <span className="truncate max-w-[65%]">
                {item.tags.join(", ")}
              </span>
            )}
          </div>
        </div>

        {/* Per-torrent files & priorities panel */}
        {showFiles && (
          <Suspense fallback={SUBPANEL_LOADING_FALLBACK}>
            <QueueTorrentFilesPanel
              id={filesPanelId}
              infoHash={item.info_hash}
              clientId={client?.id}
              onAfterUpdate={onRefreshQueue}
            />
          </Suspense>
        )}

        {/* Per-torrent trackers & swarm diagnostics panel */}
        {showDiagnostics && (
          <Suspense fallback={SUBPANEL_LOADING_FALLBACK}>
            <QueueTorrentDiagnosticsPanel
              id={diagnosticsPanelId}
              infoHash={item.info_hash}
              clientId={client?.id}
              onReannounce={onReannounce}
            />
          </Suspense>
        )}

        {/* Inline organize & priority panel */}
        {showOrganize && onUpdateMetadata && (
          <Suspense fallback={SUBPANEL_LOADING_FALLBACK}>
            <QueueOrganizePopover
              id={organizePanelId}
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
              onClose={() => setShowOrganize(false)}
            />
          </Suspense>
        )}

        {/* Explicit remove confirmation */}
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
      </div>
    </div>
  );
});
