import { useCallback, useEffect, useRef, useState } from "react";

import { AlertTriangle, Loader2, Radio, RefreshCw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollableRegion } from "@/components/ui/scrollable-region";
import {
  type DownloadTorrentDiagnosticsResponse,
  type DownloadTorrentTrackerStatus,
  FetchTimeoutError,
  fetchDownloadTorrentDiagnostics,
  isAbortError,
} from "@/lib/api";
import { formatSeedingDuration } from "@/lib/torrentLimits";

export interface QueueTorrentDiagnosticsPanelProps {
  id?: string | undefined;
  infoHash: string;
  clientId?: string | null | undefined;
  onReannounce?: ((infoHash: string) => Promise<boolean> | void) | undefined;
}

const STATUS_LABELS: Record<DownloadTorrentTrackerStatus, string> = {
  working: "Working",
  updating: "Updating",
  not_contacted: "Pending",
  disabled: "Disabled",
  error: "Error",
  unknown: "Unknown",
};

function getStatusVariant(
  status: DownloadTorrentTrackerStatus
): "successSoft" | "warningSoft" | "info" | "secondary" {
  switch (status) {
    case "working":
      return "successSoft";
    case "error":
      return "warningSoft";
    case "updating":
      return "info";
    default:
      return "secondary";
  }
}

export function QueueTorrentDiagnosticsPanel({
  id,
  infoHash,
  clientId,
  onReannounce,
}: QueueTorrentDiagnosticsPanelProps) {
  const [data, setData] = useState<DownloadTorrentDiagnosticsResponse | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [reannouncing, setReannouncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const loadDiagnostics = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchDownloadTorrentDiagnostics(
        infoHash,
        clientId,
        controller.signal
      );
      if (controller.signal.aborted) return;
      setData(result);
    } catch (err) {
      if (
        controller.signal.aborted ||
        (isAbortError(err) && !(err instanceof FetchTimeoutError))
      ) {
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load tracker diagnostics"
      );
    } finally {
      if (controllerRef.current === controller) {
        setLoading(false);
      }
    }
  }, [clientId, infoHash]);

  useEffect(() => {
    void loadDiagnostics();
    return () => {
      controllerRef.current?.abort();
    };
  }, [loadDiagnostics]);

  const handleReannounce = async () => {
    if (!onReannounce || reannouncing) return;
    setReannouncing(true);
    try {
      await onReannounce(infoHash);
      await loadDiagnostics();
    } finally {
      setReannouncing(false);
    }
  };

  const seedLabel = formatSeedingDuration(data?.seeding_time);

  return (
    <div
      id={id}
      role="region"
      aria-label="Trackers and swarm diagnostics"
      className="rounded-lg border border-border/70 bg-secondary/20 p-3 space-y-2.5 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-foreground text-[11px]">
          Trackers &amp; Swarm
        </span>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            pending={loading || reannouncing}
            onClick={() => void loadDiagnostics()}
            className="h-6 px-2 text-[11px]"
          >
            <RefreshCw
              className={`h-3 w-3 mr-1 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </Button>
          {onReannounce && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              pending={loading || reannouncing}
              onClick={() => void handleReannounce()}
              className="h-6 px-2 text-[11px]"
            >
              {reannouncing ? (
                <Loader2
                  className="h-3 w-3 mr-1 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Radio className="h-3 w-3 mr-1" aria-hidden="true" />
              )}
              Reannounce
            </Button>
          )}
        </div>
      </div>

      {loading && !data && (
        <div className="flex items-center gap-2 py-2 text-[11px] text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          <span>Loading tracker &amp; swarm status...</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-1.5 rounded-md border border-destructive/30 bg-destructive/10 px-2.5 py-1.5 text-[11px] text-destructive"
        >
          <AlertTriangle
            className="h-3.5 w-3.5 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>{error}</span>
        </div>
      )}

      {data && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-muted-foreground">
            <span>Seeds: {data.num_seeds ?? 0}</span>
            <span>Leechers: {data.num_leeches ?? 0}</span>
            {typeof data.peers_connected === "number" && (
              <span>Peers: {data.peers_connected}</span>
            )}
            {typeof data.peers_sending_to_us === "number" &&
              typeof data.peers_getting_from_us === "number" && (
                <span>
                  {data.peers_sending_to_us}↓ / {data.peers_getting_from_us}↑
                </span>
              )}
            {seedLabel && <span>{seedLabel}</span>}
          </div>

          {data.trackers.length === 0 ? (
            <p className="text-[11px] text-muted-foreground">
              No trackers reported for this torrent.
            </p>
          ) : (
            <ScrollableRegion
              as="ul"
              aria-label="Tracker list"
              className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5"
            >
              {data.trackers.map((tracker, idx) => (
                <li
                  key={`${tracker.url}-${idx}`}
                  className="rounded-md border border-border/60 bg-background/80 px-2.5 py-1.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-mono text-[11px] text-foreground truncate"
                      title={tracker.url}
                    >
                      {tracker.url}
                    </span>
                    <Badge
                      as="span"
                      variant={getStatusVariant(tracker.status)}
                      className="text-[10px] px-1.5 py-0 shrink-0"
                    >
                      {STATUS_LABELS[tracker.status]}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono tabular-nums text-muted-foreground">
                    {typeof tracker.num_seeds === "number" && (
                      <span>S:{tracker.num_seeds}</span>
                    )}
                    {typeof tracker.num_leeches === "number" && (
                      <span>L:{tracker.num_leeches}</span>
                    )}
                    {typeof tracker.num_peers === "number" && (
                      <span>P:{tracker.num_peers}</span>
                    )}
                    {tracker.message && (
                      <span className="font-sans text-muted-foreground break-words">
                        {tracker.message}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ScrollableRegion>
          )}
        </>
      )}
    </div>
  );
}
