import { useId, useMemo, useState } from "react";

import {
  Activity,
  AlertTriangle,
  HardDriveDownload,
  Loader2,
  Pause,
  Play,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ModalDialog } from "@/components/ui/modal-dialog";
import type { DownloadTorrentItem } from "@/lib/api";
import { convertSizeToGB } from "@/lib/searchUtils";

type QueueFilterTab = "all" | "downloading" | "seeding" | "paused";

interface DownloadsQueueDrawerProps {
  open: boolean;
  onClose: () => void;
  clientName: string;
  torrents: DownloadTorrentItem[];
  loading: boolean;
  error: string | null;
  actionPendingHashes: Set<string>;
  onRefresh: () => void;
  onAction: (
    infoHash: string,
    action: "pause" | "resume" | "remove",
    deleteFiles?: boolean
  ) => Promise<boolean>;
  restoreFocusTo?: HTMLElement | null;
}

function formatSpeed(bytesPerSec: number): string {
  if (!bytesPerSec || bytesPerSec <= 0) return "0 B/s";
  if (bytesPerSec >= 1024 ** 2) {
    return `${(bytesPerSec / 1024 ** 2).toFixed(1)} MB/s`;
  }
  if (bytesPerSec >= 1024) {
    return `${(bytesPerSec / 1024).toFixed(0)} KB/s`;
  }
  return `${Math.round(bytesPerSec)} B/s`;
}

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

export function DownloadsQueueDrawer({
  open,
  onClose,
  clientName,
  torrents,
  loading,
  error,
  actionPendingHashes,
  onRefresh,
  onAction,
  restoreFocusTo,
}: DownloadsQueueDrawerProps) {
  const [activeTab, setActiveTab] = useState<QueueFilterTab>("all");
  const [confirmRemoveHash, setConfirmRemoveHash] = useState<string | null>(
    null
  );
  const titleId = useId();

  const counts = useMemo(() => {
    let downloading = 0;
    let seeding = 0;
    let paused = 0;
    for (const item of torrents) {
      if (
        item.state === "downloading" ||
        item.state === "queued" ||
        item.state === "checking" ||
        item.state === "stalled"
      ) {
        downloading++;
      } else if (item.state === "seeding") {
        seeding++;
      } else if (item.state === "paused") {
        paused++;
      }
    }
    return { all: torrents.length, downloading, seeding, paused };
  }, [torrents]);

  const visibleTorrents = useMemo(() => {
    if (activeTab === "all") return torrents;
    if (activeTab === "downloading") {
      return torrents.filter(
        (t) =>
          t.state === "downloading" ||
          t.state === "queued" ||
          t.state === "checking" ||
          t.state === "stalled"
      );
    }
    if (activeTab === "seeding") {
      return torrents.filter((t) => t.state === "seeding");
    }
    return torrents.filter((t) => t.state === "paused");
  }, [activeTab, torrents]);

  const tabs: Array<{ id: QueueFilterTab; label: string; count: number }> = [
    { id: "all", label: "All", count: counts.all },
    { id: "downloading", label: "Downloading", count: counts.downloading },
    { id: "seeding", label: "Seeding", count: counts.seeding },
    { id: "paused", label: "Paused", count: counts.paused },
  ];

  return (
    <ModalDialog
      open={open}
      onClose={() => {
        setConfirmRemoveHash(null);
        onClose();
      }}
      labelledBy={titleId}
      restoreFocusTo={restoreFocusTo}
      containerClassName="justify-end items-stretch p-0"
      backdropClassName="bg-black/40 backdrop-blur-[1px]"
      panelClassName="flex flex-col w-full max-w-lg h-full bg-background border-l border-border shadow-2xl animate-in slide-in-from-right duration-200"
    >
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-border/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <HardDriveDownload
              className="h-5 w-5 text-primary shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2
                id={titleId}
                className="text-base font-bold text-foreground truncate"
              >
                Downloads Queue
              </h2>
              <p className="text-xs text-muted-foreground truncate">
                {clientName} · {torrents.length} torrent
                {torrents.length === 1 ? "" : "s"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onRefresh}
              disabled={loading}
              aria-label="Refresh download queue"
              className="h-8 w-8 rounded-full"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              aria-label="Close downloads queue"
              className="h-8 w-8 rounded-full"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        {/* Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter download queue"
          className="flex items-center gap-1.5 px-5 py-2.5 border-b border-border/50 bg-secondary/20 overflow-x-auto"
        >
          {tabs.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  selected
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                }`}
              >
                <span>{tab.label}</span>
                <span className="font-mono tabular-nums text-[10px] opacity-85">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive flex items-start gap-2"
            >
              <AlertTriangle
                className="h-4 w-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">Download client unreachable</p>
                <p className="opacity-90 mt-0.5">{error}</p>
              </div>
            </div>
          )}

          {loading && torrents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-2">
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              <p className="text-xs">Loading active torrents...</p>
            </div>
          ) : visibleTorrents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-muted-foreground gap-2">
              <Activity className="h-6 w-6 opacity-50" aria-hidden="true" />
              <p className="text-sm font-medium text-foreground">
                No torrents in this view
              </p>
              <p className="text-xs max-w-xs">
                Send a torrent from search results to track live progress here.
              </p>
            </div>
          ) : (
            visibleTorrents.map((item) => {
              const hashKey = item.info_hash.toLowerCase();
              const isPending = actionPendingHashes.has(hashKey);
              const pct = Math.min(
                100,
                Math.max(0, Math.round(item.progress * 100))
              );
              const eta = formatEta(item.eta);
              const isPaused = item.state === "paused";
              const isConfirmingRemove = confirmRemoveHash === hashKey;

              return (
                <div
                  key={item.info_hash}
                  className="rounded-xl border border-border/70 bg-card/80 p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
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
                            ↓ {formatSpeed(item.download_speed)}
                          </span>
                        )}
                        {item.upload_speed > 0 && (
                          <span className="font-mono tabular-nums text-badge-success">
                            ↑ {formatSpeed(item.upload_speed)}
                          </span>
                        )}
                        {eta && (
                          <span className="font-mono tabular-nums">
                            ETA {eta}
                          </span>
                        )}
                        {item.category && (
                          <span className="rounded bg-secondary px-1.5 py-0 text-[10px]">
                            {item.category}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        variant="ghost"
                        size="minIcon"
                        disabled={isPending}
                        aria-label={
                          isPaused
                            ? `Resume ${item.name}`
                            : `Pause ${item.name}`
                        }
                        onClick={() =>
                          void onAction(
                            item.info_hash,
                            isPaused ? "resume" : "pause"
                          )
                        }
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
                      <Button
                        type="button"
                        variant="ghost"
                        size="minIcon"
                        disabled={isPending}
                        aria-label={`Remove ${item.name}`}
                        onClick={() =>
                          setConfirmRemoveHash(
                            isConfirmingRemove ? null : hashKey
                          )
                        }
                        className="h-7 w-7 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>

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
                          onClick={async () => {
                            const ok = await onAction(
                              item.info_hash,
                              "remove",
                              false
                            );
                            if (ok) setConfirmRemoveHash(null);
                          }}
                          className="h-7 text-[11px] px-2.5"
                        >
                          Remove torrent only
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={isPending}
                          onClick={async () => {
                            const ok = await onAction(
                              item.info_hash,
                              "remove",
                              true
                            );
                            if (ok) setConfirmRemoveHash(null);
                          }}
                          className="h-7 text-[11px] px-2.5"
                        >
                          Delete torrent &amp; files
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmRemoveHash(null)}
                          className="h-7 text-[11px] px-2"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </ModalDialog>
  );
}
