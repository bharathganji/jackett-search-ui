import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  AlertTriangle,
  Loader2,
  Lock,
  Magnet,
  RefreshCw,
  Search,
  Unlock,
} from "lucide-react";
import { Virtuoso } from "react-virtuoso";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  type FlatFileTreeRow,
  type TorrentInspectResponse,
  buildFileTree,
  flattenVisibleFileTree,
  formatBytesCompact,
  getFileExtension,
  normalizeExtensionKey,
} from "@/lib/torrentInspectApi";

import { TorrentFileTreeRow } from "./TorrentFileTreeRow";

const ESTIMATED_ROW_HEIGHT_PX = 40;
const MAX_TREE_VIEWPORT_HEIGHT_PX = 380;

interface TorrentFilesTabProps {
  loading: boolean;
  error: string | null;
  data: TorrentInspectResponse | null;
  hasTorrentLink: boolean;
  fallbackTitle: string;
  fallbackInfoHash: string | null;
  onRetry: () => void;
}

export function TorrentFilesTab({
  loading,
  error,
  data,
  hasTorrentLink,
  fallbackTitle,
  fallbackInfoHash,
  onRetry,
}: TorrentFilesTabProps) {
  const [fileFilter, setFileFilter] = useState("");
  const deferredFileFilter = useDeferredValue(fileFilter);
  const [selectedExt, setSelectedExt] = useState<string | null>(null);
  const [collapsedPaths, setCollapsedPaths] = useState<Set<string>>(
    () => new Set()
  );

  useEffect(() => {
    setFileFilter("");
    setSelectedExt(null);
    setCollapsedPaths(new Set());
  }, [data]);

  const toggleFolder = useCallback((path: string) => {
    setCollapsedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  }, []);

  const filteredFiles = useMemo(() => {
    if (!data || data.source !== "torrent") return [];
    const needle = deferredFileFilter.trim().toLowerCase();
    return data.files.filter((file) => {
      const matchesText = !needle || file.path.toLowerCase().includes(needle);
      const matchesExt =
        selectedExt === null || getFileExtension(file.path) === selectedExt;
      return matchesText && matchesExt;
    });
  }, [data, deferredFileFilter, selectedExt]);

  const treeNodes = useMemo(
    () => buildFileTree(filteredFiles, data?.suspicious_files ?? []),
    [data?.suspicious_files, filteredFiles]
  );

  const visibleRows = useMemo<FlatFileTreeRow[]>(
    () => flattenVisibleFileTree(treeNodes, collapsedPaths),
    [treeNodes, collapsedPaths]
  );

  const maxFileSize = useMemo(() => {
    let max = 0;
    for (const file of filteredFiles) {
      if (file.size > max) max = file.size;
    }
    return max;
  }, [filteredFiles]);

  const renderRow = useCallback(
    (_index: number, row: FlatFileTreeRow) => (
      <TorrentFileTreeRow
        node={row.node}
        depth={row.depth}
        isCollapsed={row.isCollapsed}
        maxFileSize={maxFileSize}
        onToggleFolder={toggleFolder}
      />
    ),
    [maxFileSize, toggleFolder]
  );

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

  if (!data) return null;

  if (data.source === "magnet") {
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

  return (
    <div className="space-y-3.5">
      {/* Metadata strip */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border/60 bg-secondary/20 p-2.5 text-[11px]">
        <Badge
          variant={data.is_private ? "warningSoft" : "secondary"}
          className="text-[10px] gap-1"
        >
          {data.is_private ? (
            <Lock className="h-2.5 w-2.5" aria-hidden="true" />
          ) : (
            <Unlock className="h-2.5 w-2.5" aria-hidden="true" />
          )}
          {data.is_private ? "Private" : "Public"}
        </Badge>
        <Badge variant="outline" className="text-[10px] font-mono">
          {data.total_files} file{data.total_files === 1 ? "" : "s"} ·{" "}
          {formatBytesCompact(data.total_size)}
        </Badge>
        {data.trackers.length > 0 && (
          <Badge variant="outline" className="text-[10px] font-mono">
            {data.trackers.length} tracker
            {data.trackers.length === 1 ? "" : "s"}
          </Badge>
        )}
        {data.piece_length && data.piece_count && (
          <Badge variant="outline" className="text-[10px] font-mono">
            {data.piece_count} × {formatBytesCompact(data.piece_length)}
          </Badge>
        )}
        {data.comment && (
          <p className="w-full text-[11px] text-muted-foreground break-words pt-1 border-t border-border/40">
            {data.comment}
          </p>
        )}
      </div>

      {/* Suspicious files warning */}
      {data.suspicious_files.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 p-3 space-y-1.5 text-xs text-destructive"
        >
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Suspicious executable file
              {data.suspicious_files.length === 1 ? "" : "s"} detected (
              {data.suspicious_files.length})
            </span>
          </div>
          <ul className="list-disc pl-5 space-y-0.5 font-mono text-[11px]">
            {data.suspicious_files.slice(0, 5).map((path) => (
              <li key={path} className="break-all">
                {path}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Filter input */}
      <div className="relative">
        <Search
          className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <Input
          type="text"
          value={fileFilter}
          onChange={(e) => setFileFilter(e.target.value)}
          placeholder="Filter files by name..."
          aria-label="Filter torrent files"
          className="h-8 pl-8 text-xs rounded-lg"
        />
      </div>

      {/* Extension summary chips */}
      {data.extensions.length > 0 && (
        <div
          role="group"
          aria-label="Filter by file extension"
          className="flex flex-wrap gap-1.5"
        >
          <button
            type="button"
            aria-pressed={selectedExt === null}
            onClick={() => setSelectedExt(null)}
            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border transition-colors ${
              selectedExt === null
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-secondary/40 text-muted-foreground border-border/60 hover:text-foreground"
            }`}
          >
            All ({data.files.length})
          </button>
          {data.extensions.slice(0, 8).map((ext) => {
            const normalizedExt = normalizeExtensionKey(ext.extension);
            const active = selectedExt === normalizedExt;
            return (
              <button
                key={ext.extension}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedExt(active ? null : normalizedExt)}
                className={`px-2 py-0.5 rounded-full text-[11px] font-mono border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-secondary/40 text-muted-foreground border-border/60 hover:text-foreground"
                }`}
              >
                {ext.extension} ({ext.count})
              </button>
            );
          })}
        </div>
      )}

      {/* Truncation notice */}
      {data.truncated && (
        <p className="text-[11px] text-muted-foreground bg-muted/40 rounded-lg px-2.5 py-1.5 border border-border/50">
          Showing first {data.files.length} of {data.total_files} files.
        </p>
      )}

      {/* Collapsible file tree */}
      <div
        tabIndex={0}
        role="region"
        aria-label="Torrent file list"
        className="rounded-xl border border-border/60 bg-card/40 p-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-transparent focus-visible:ring-2 focus-visible:ring-ring"
      >
        {visibleRows.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-6">
            No files match your filter.
          </p>
        ) : (
          <Virtuoso
            data={visibleRows}
            initialItemCount={Math.min(visibleRows.length, 20)}
            overscan={200}
            computeItemKey={(_index, row) => row.node.path}
            itemContent={renderRow}
            style={{
              height: `${Math.min(
                MAX_TREE_VIEWPORT_HEIGHT_PX,
                Math.max(
                  ESTIMATED_ROW_HEIGHT_PX,
                  visibleRows.length * ESTIMATED_ROW_HEIGHT_PX
                )
              )}px`,
            }}
          />
        )}
      </div>
    </div>
  );
}
