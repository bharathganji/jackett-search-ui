import { AlertTriangle, Loader2, Magnet, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { TorrentInspectResponse } from "@/lib/torrentInspectApi";

interface TorrentFilesStatusPanelProps {
  hasTorrentLink: boolean;
  loading: boolean;
  error: string | null;
  data: TorrentInspectResponse | null;
  fallbackTitle: string;
  fallbackInfoHash: string | null;
  onRetry: () => void;
}

export function TorrentFilesStatusPanel({
  hasTorrentLink,
  loading,
  error,
  data,
  fallbackTitle,
  fallbackInfoHash,
  onRetry,
}: TorrentFilesStatusPanelProps) {
  if (!hasTorrentLink) {
    return (
      <div className="rounded-xl border border-border/70 bg-secondary/20 p-5 text-center space-y-2.5">
        <Magnet
          className="h-7 w-7 mx-auto text-primary/80"
          aria-hidden="true"
        />
        <p className="text-sm font-semibold text-foreground">
          Magnet-only release
        </p>
        <p className="text-xs text-muted-foreground leading-relaxed">
          File tree inspection requires a{" "}
          <code className="font-mono">.torrent</code> download link. This
          release provides only a magnet URI.
        </p>
        <div className="pt-1 text-left rounded-lg bg-background/80 border border-border/60 p-2.5 space-y-1 text-[11px]">
          <p className="truncate font-semibold text-foreground">
            {fallbackTitle}
          </p>
          {fallbackInfoHash && (
            <p className="font-mono text-muted-foreground break-all">
              InfoHash: {fallbackInfoHash}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center justify-center py-12 gap-2.5 text-muted-foreground"
      >
        <Loader2
          className="h-6 w-6 animate-spin text-primary"
          aria-hidden="true"
        />
        <p className="text-xs font-medium">Inspecting .torrent file tree...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 space-y-3"
      >
        <div className="flex items-start gap-2 text-destructive">
          <AlertTriangle
            className="h-4 w-4 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1 text-xs">
            <p className="font-semibold">Unable to inspect torrent files</p>
            <p className="opacity-90">{error}</p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="h-8 text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
          Retry inspection
        </Button>
      </div>
    );
  }

  if (data?.source === "magnet") {
    return (
      <div className="rounded-xl border border-border/70 bg-secondary/20 p-5 text-center space-y-2.5">
        <Magnet
          className="h-7 w-7 mx-auto text-primary/80"
          aria-hidden="true"
        />
        <p className="text-sm font-semibold text-foreground">
          Tracker redirected to a magnet URI
        </p>
        <p className="text-xs text-muted-foreground leading-relaxed">
          File previews require a <code className="font-mono">.torrent</code>{" "}
          file. Metadata is unavailable until your download client fetches it
          from peers.
        </p>
        <div className="pt-1 text-left rounded-lg bg-background/80 border border-border/60 p-2.5 space-y-1 text-[11px]">
          <p className="truncate font-semibold text-foreground">
            {data.name || fallbackTitle}
          </p>
          {(data.info_hash || fallbackInfoHash) && (
            <p className="font-mono text-muted-foreground break-all">
              InfoHash: {data.info_hash || fallbackInfoHash}
            </p>
          )}
        </div>
      </div>
    );
  }

  return null;
}
