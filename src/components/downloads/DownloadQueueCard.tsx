import { memo } from "react";

import {
  AlertTriangle,
  Loader2,
  Pause,
  Play,
  RefreshCcw,
  Trash2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DownloadTorrentItem } from "@/lib/api";
import { formatTransferSpeed } from "@/lib/downloadQueueUtils";
import { convertSizeToGB } from "@/lib/searchUtils";

function formatEta(etaSeconds: number | null): string | null {
  if (etaSeconds === null || etaSeconds < 0 || etaSeconds >= 8640000) {
    return null;
  }
  if (etaSeconds < 60) return `${etaSeconds}s`;
  const mins = Math.floor(etaSeconds / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs < 24) return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `${days}d`;
}

export interface DownloadQueueCardProps {
  item: DownloadTorrentItem;
  index: number;
  clientName: string;
  isPending: boolean;
  isConfirmingRemove: boolean;
  isSelected?: boolean | undefined;
  onToggleSelect?: ((infoHash: string) => void) | undefined;
  onTogglePauseResume: (infoHash: string, isPaused: boolean) => void;
  onRecheck?: ((infoHash: string) => void) | undefined;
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
  isPending,
  isConfirmingRemove,
  isSelected = false,
  onToggleSelect,
  onTogglePauseResume,
  onRecheck,
  onToggleConfirmRemove,
  onConfirmRemove,
  onCancelRemove,
  onRegisterRemoveButton,
}: DownloadQueueCardProps) {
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
              <input
                type="checkbox"
                checked={isSelected}
                onChange={() => onToggleSelect(item.info_hash)}
                aria-label={`Select ${item.name}`}
                className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary cursor-pointer shrink-0"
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
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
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
            <Button
              ref={(el) => onRegisterRemoveButton(hashKey, el)}
              type="button"
              variant="ghost"
              size="minIcon"
              disabled={isPending}
              aria-label={`Remove ${item.name}`}
              onClick={() => onToggleConfirmRemove(hashKey, isConfirmingRemove)}
              className="h-7 w-7 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {item.error_message && (
          <div
            role="alert"
            className="flex items-start gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-1.5 text-[11px] text-destructive"
          >
            <AlertTriangle
              className="h-3.5 w-3.5 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span className="break-words">{item.error_message}</span>
          </div>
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
                    ? "bg-muted-foreground/60"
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

        {/* Explicit remove confirmation */}
        {isConfirmingRemove && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-2.5 space-y-2">
            <p className="text-[11px] font-medium text-foreground">
              Remove this torrent from {clientName}?
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() =>
                  onConfirmRemove(item.info_hash, hashKey, false, index)
                }
                className="h-7 text-[11px] px-2.5"
              >
                Remove torrent only
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={isPending}
                onClick={() =>
                  onConfirmRemove(item.info_hash, hashKey, true, index)
                }
                className="h-7 text-[11px] px-2.5"
              >
                Delete torrent &amp; files
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onCancelRemove(hashKey)}
                className="h-7 text-[11px] px-2"
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
