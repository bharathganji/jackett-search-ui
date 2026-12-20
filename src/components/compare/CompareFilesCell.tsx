import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { AlertTriangle, FileSearch, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { LiveStatusRegion } from "@/components/ui/live-status-region";
import { getPrimaryDownloadLink } from "@/lib/searchUtils";
import {
  type TorrentInspectResponse,
  formatBytesCompact,
  inspectTorrent,
} from "@/lib/torrentInspectApi";
import type { JackettSearchResult } from "@/types/search";

interface CompareFilesCellProps {
  item: JackettSearchResult;
}

export function CompareFilesCell({ item }: CompareFilesCellProps) {
  const downloadUrl = getPrimaryDownloadLink(item);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<TorrentInspectResponse | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setError(null);
    setData(null);

    return () => {
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [downloadUrl]);

  const handleInspect = useCallback(async () => {
    if (!downloadUrl) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const response = await inspectTorrent(downloadUrl, controller.signal);
      if (!controller.signal.aborted) {
        setData(response);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(
          err instanceof Error ? err.message : "Failed to inspect torrent files"
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [downloadUrl]);

  const topFiles = useMemo(() => {
    if (!data) return [];
    return [...data.files].sort((a, b) => b.size - a.size).slice(0, 3);
  }, [data]);

  const topExtensions = useMemo(() => {
    if (!data) return [];
    return [...data.extensions].sort((a, b) => b.size - a.size).slice(0, 3);
  }, [data]);

  const staticFilesCount =
    item.Files !== null && item.Files !== undefined
      ? item.Files.toLocaleString()
      : "--";

  const inspectionStatus = loading
    ? `Inspecting torrent contents for ${item.Title}...`
    : data
      ? `Inspection complete for ${item.Title}: ${data.total_files.toLocaleString()} total entries.`
      : "";

  return (
    <div className="space-y-1.5">
      <LiveStatusRegion srOnly message={inspectionStatus} />
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono tabular-nums text-muted-foreground">
          {data
            ? `${data.total_files.toLocaleString()} files`
            : staticFilesCount}
        </span>
        {downloadUrl ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => void handleInspect()}
            className="h-6 px-2 text-[10px] rounded-full gap-1 shrink-0"
          >
            {loading ? (
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
            ) : (
              <FileSearch className="h-3 w-3" aria-hidden="true" />
            )}
            <span>{data ? "Refresh" : "Inspect files"}</span>
          </Button>
        ) : (
          <span className="text-[10px] text-muted-foreground">Magnet only</span>
        )}
      </div>

      {error && (
        <p role="alert" className="text-[10px] text-destructive break-words">
          {error}
        </p>
      )}

      {data && (
        <div className="rounded-lg border border-border/60 bg-secondary/20 p-2 space-y-1.5 text-[10px]">
          {data.suspicious_files.length > 0 && (
            <div
              role="alert"
              className="flex items-center gap-1 text-destructive font-semibold"
            >
              <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                {data.suspicious_files.length} suspicious{" "}
                {data.suspicious_files.length === 1 ? "file" : "files"}
              </span>
            </div>
          )}

          {topExtensions.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {topExtensions.map((ext) => (
                <span
                  key={ext.extension}
                  className="rounded bg-secondary px-1.5 py-0.5 font-mono text-foreground/85"
                >
                  {ext.extension} ({ext.count})
                </span>
              ))}
            </div>
          )}

          {topFiles.length > 0 && (
            <ul className="space-y-0.5 text-muted-foreground">
              {topFiles.map((file) => {
                const name = file.path.split("/").pop() ?? file.path;
                return (
                  <li
                    key={file.path}
                    className="flex items-center justify-between gap-1.5"
                  >
                    <span
                      className="truncate text-foreground/85"
                      title={file.path}
                    >
                      {name}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {formatBytesCompact(file.size)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
