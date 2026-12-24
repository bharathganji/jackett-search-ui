import {
  type HTMLAttributes,
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { AlertTriangle, FileText, Loader2, RefreshCw } from "lucide-react";
import { Virtuoso } from "react-virtuoso";

import { Button } from "@/components/ui/button";
import {
  type DownloadTorrentFileItem,
  type DownloadTorrentFilePriority,
  FetchTimeoutError,
  fetchDownloadTorrentFiles,
  isAbortError,
  updateDownloadTorrentFilesPriority,
} from "@/lib/api";
import { formatBytesCompact } from "@/lib/formatSize";
import { toast } from "@/lib/toast";

const PRIORITY_OPTIONS: Array<{
  value: DownloadTorrentFilePriority;
  label: string;
}> = [
  { value: 0, label: "Skip" },
  { value: 1, label: "Normal" },
  { value: 6, label: "High" },
  { value: 7, label: "Max" },
];

const VIRTUALIZATION_THRESHOLD = 30;
const VIRTUALIZED_LIST_HEIGHT_PX = 224;

interface QueueTorrentFileRowProps {
  file: DownloadTorrentFileItem;
  isBusy: boolean;
  onPriorityChange: (
    fileIndex: number,
    priority: DownloadTorrentFilePriority
  ) => void;
}

const QueueTorrentFileRow = memo(function QueueTorrentFileRow({
  file,
  isBusy,
  onPriorityChange,
}: QueueTorrentFileRowProps) {
  const pct = Math.round(file.progress * 100);
  const fileName = file.path.split("/").pop() ?? file.path;

  return (
    <li className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
      <div className="min-w-0 flex-1 space-y-0.5">
        <p
          className={`truncate font-mono text-[11px] ${
            file.priority === 0
              ? "line-through text-muted-foreground"
              : "text-foreground"
          }`}
          title={file.path}
        >
          {fileName}
        </p>
        <div className="flex items-center gap-2 text-[10px] text-muted-foreground font-mono tabular-nums">
          <span>{formatBytesCompact(file.size)}</span>
          <span>{pct}%</span>
        </div>
      </div>
      <select
        aria-label={`Priority for ${fileName}`}
        disabled={isBusy}
        value={file.priority}
        onChange={(e) => {
          const nextVal = Number(e.target.value) as DownloadTorrentFilePriority;
          onPriorityChange(file.index, nextVal);
        }}
        className="h-7 rounded-md border border-border bg-background px-1.5 text-[11px] text-foreground focus:outline-none focus:ring-2 focus:ring-ring shrink-0"
      >
        {PRIORITY_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </li>
  );
});

const VirtualizedFileList = forwardRef<
  HTMLUListElement,
  HTMLAttributes<HTMLUListElement>
>(function VirtualizedFileList({ className = "", ...props }, ref) {
  return (
    <ul
      ref={ref}
      {...props}
      className={`divide-y divide-border/40 pr-0.5 ${className}`.trim()}
    />
  );
});

export interface QueueTorrentFilesPanelProps {
  id?: string | undefined;
  infoHash: string;
  clientId?: string | null | undefined;
  onAfterUpdate?: (() => void) | undefined;
}

export const QueueTorrentFilesPanel = memo(function QueueTorrentFilesPanel({
  id,
  infoHash,
  clientId,
  onAfterUpdate,
}: QueueTorrentFilesPanelProps) {
  const [files, setFiles] = useState<DownloadTorrentFileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingIndices, setUpdatingIndices] = useState<Set<number>>(
    () => new Set()
  );
  const [reloadNonce, setReloadNonce] = useState(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    void fetchDownloadTorrentFiles(infoHash, clientId, controller.signal)
      .then((res) => {
        if (!mountedRef.current || controller.signal.aborted) return;
        setFiles(res.files);
      })
      .catch((err: unknown) => {
        if (
          !mountedRef.current ||
          controller.signal.aborted ||
          (isAbortError(err) && !(err instanceof FetchTimeoutError))
        ) {
          return;
        }
        setError(
          err instanceof Error ? err.message : "Failed to load torrent files"
        );
      })
      .finally(() => {
        if (mountedRef.current && !controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [clientId, infoHash, reloadNonce]);

  const applyPriority = useCallback(
    async (fileIndices: number[], priority: DownloadTorrentFilePriority) => {
      if (fileIndices.length === 0) return;
      setUpdatingIndices((prev) => {
        const next = new Set(prev);
        for (const idx of fileIndices) next.add(idx);
        return next;
      });
      try {
        await updateDownloadTorrentFilesPriority({
          client_id: clientId ?? null,
          hash: infoHash,
          file_indices: fileIndices,
          priority,
        });
        if (!mountedRef.current) return;
        const indexSet = new Set(fileIndices);
        setFiles((prev) =>
          prev.map((f) => (indexSet.has(f.index) ? { ...f, priority } : f))
        );
        const label =
          PRIORITY_OPTIONS.find((o) => o.value === priority)?.label ??
          "Updated";
        toast.success(
          `Set ${fileIndices.length} file${fileIndices.length === 1 ? "" : "s"} to ${label}`
        );
        onAfterUpdate?.();
      } catch (err) {
        if (!mountedRef.current) return;
        toast.error(
          err instanceof Error ? err.message : "Failed to update file priority"
        );
      } finally {
        if (mountedRef.current) {
          setUpdatingIndices((prev) => {
            const next = new Set(prev);
            for (const idx of fileIndices) next.delete(idx);
            return next;
          });
        }
      }
    },
    [clientId, infoHash, onAfterUpdate]
  );

  const handleSinglePriorityChange = useCallback(
    (fileIndex: number, priority: DownloadTorrentFilePriority) => {
      void applyPriority([fileIndex], priority);
    },
    [applyPriority]
  );

  const renderVirtualizedRow = useCallback(
    (_index: number, file: DownloadTorrentFileItem) => (
      <QueueTorrentFileRow
        file={file}
        isBusy={updatingIndices.has(file.index)}
        onPriorityChange={handleSinglePriorityChange}
      />
    ),
    [handleSinglePriorityChange, updatingIndices]
  );

  const isBusy = updatingIndices.size > 0;

  return (
    <div
      id={id}
      role="region"
      aria-label="Torrent files and priorities"
      className="rounded-lg border border-border/70 bg-secondary/20 p-2.5 space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-foreground">
          <FileText className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>Files ({files.length})</span>
        </div>
        <div className="flex items-center gap-1">
          {files.length > 1 && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                pending={loading || isBusy}
                onClick={() =>
                  void applyPriority(
                    files.map((f) => f.index),
                    1
                  )
                }
                className="h-6 px-2 text-[10px]"
              >
                Normal all
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                pending={loading || isBusy}
                onClick={() =>
                  void applyPriority(
                    files.map((f) => f.index),
                    0
                  )
                }
                className="h-6 px-2 text-[10px]"
              >
                Skip all
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            pending={loading}
            aria-label="Refresh torrent files"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="h-6 w-6 rounded-full"
          >
            <RefreshCw
              className={`h-3 w-3 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
          </Button>
        </div>
      </div>

      {loading ? (
        <div
          role="status"
          className="flex items-center justify-center gap-2 py-4 text-xs text-muted-foreground"
        >
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Loading torrent files...</span>
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/10 px-2.5 py-2 text-[11px] text-destructive"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <AlertTriangle
              className="h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <span className="truncate">{error}</span>
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="h-6 px-2 text-[10px] shrink-0"
          >
            Retry
          </Button>
        </div>
      ) : files.length === 0 ? (
        <p className="text-[11px] text-muted-foreground text-center py-3">
          No files reported yet (magnet metadata may still be fetching).
        </p>
      ) : files.length > VIRTUALIZATION_THRESHOLD ? (
        <Virtuoso
          data={files}
          computeItemKey={(_index, file) => file.index}
          initialItemCount={Math.min(files.length, 10)}
          overscan={200}
          components={{ List: VirtualizedFileList }}
          itemContent={renderVirtualizedRow}
          style={{ height: `${VIRTUALIZED_LIST_HEIGHT_PX}px` }}
        />
      ) : (
        <ul className="max-h-56 overflow-y-auto divide-y divide-border/40 pr-0.5">
          {files.map((file) => (
            <QueueTorrentFileRow
              key={file.index}
              file={file}
              isBusy={updatingIndices.has(file.index)}
              onPriorityChange={handleSinglePriorityChange}
            />
          ))}
        </ul>
      )}
    </div>
  );
});
