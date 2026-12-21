import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  AlertTriangle,
  Loader2,
  Magnet,
  RefreshCw,
  Search,
} from "lucide-react";
import { Virtuoso } from "react-virtuoso";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  type FileTreeNode,
  type FlatFileTreeRow,
  type TorrentInspectResponse,
  buildFileTree,
  collectDescendantFileIndices,
  computeUnwantedCountByFolderPath,
  flattenVisibleFileTree,
  getFileExtension,
  isSuspiciousFilePath,
  normalizeExtensionKey,
} from "@/lib/torrentInspectApi";

import { TorrentFileTreeRow } from "./TorrentFileTreeRow";
import { TorrentFilesSelectionBar } from "./TorrentFilesSelectionBar";
import { TorrentFilesSummaryHeader } from "./TorrentFilesSummaryHeader";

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
  canSelectFiles?: boolean;
  unwantedFileIndices?: ReadonlySet<number>;
  onChangeUnwantedFileIndices?: (next: Set<number>) => void;
}

const EMPTY_SET: ReadonlySet<number> = new Set();
const EMPTY_COUNT_MAP: ReadonlyMap<string, number> = new Map();

export function TorrentFilesTab({
  loading,
  error,
  data,
  hasTorrentLink,
  fallbackTitle,
  fallbackInfoHash,
  onRetry,
  canSelectFiles = false,
  unwantedFileIndices = EMPTY_SET,
  onChangeUnwantedFileIndices,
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
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const indexedFiles = useMemo(() => {
    if (!data || data.source !== "torrent") return [];
    return data.files.map((file, idx) => ({
      ...file,
      index:
        typeof file.index === "number" &&
        Number.isInteger(file.index) &&
        file.index >= 0
          ? file.index
          : idx,
    }));
  }, [data]);

  const filteredFiles = useMemo(() => {
    const needle = deferredFileFilter.trim().toLowerCase();
    return indexedFiles.filter(
      (file) =>
        (!needle || file.path.toLowerCase().includes(needle)) &&
        (selectedExt === null || getFileExtension(file.path) === selectedExt)
    );
  }, [indexedFiles, deferredFileFilter, selectedExt]);

  const selectionEnabled = Boolean(
    canSelectFiles &&
    data &&
    data.source === "torrent" &&
    !data.truncated &&
    indexedFiles.length > 0 &&
    onChangeUnwantedFileIndices
  );

  const suspiciousIndices = useMemo(() => {
    if (!data || data.source !== "torrent") return [];
    const suspiciousSet = new Set(data.suspicious_files);
    return indexedFiles
      .filter((file) => isSuspiciousFilePath(file.path, suspiciousSet))
      .map((file) => file.index);
  }, [data, indexedFiles]);

  const selectionStats = useMemo(() => {
    let selectedCount = 0;
    let selectedBytes = 0;
    for (const file of indexedFiles) {
      if (!unwantedFileIndices.has(file.index)) {
        selectedCount += 1;
        selectedBytes += file.size;
      }
    }
    return { selectedCount, selectedBytes };
  }, [indexedFiles, unwantedFileIndices]);

  const allSuspiciousSkipped =
    suspiciousIndices.length > 0 &&
    suspiciousIndices.every((idx) => unwantedFileIndices.has(idx));

  const unwantedFileIndicesRef = useRef(unwantedFileIndices);
  unwantedFileIndicesRef.current = unwantedFileIndices;

  const handleToggleSelection = useCallback(
    (node: FileTreeNode) => {
      if (!onChangeUnwantedFileIndices) return;
      const indices =
        node.descendantFileIndices ?? collectDescendantFileIndices(node);
      if (indices.length === 0) return;
      const current = unwantedFileIndicesRef.current;
      const allSelected = indices.every((idx) => !current.has(idx));
      const next = new Set(current);
      for (const idx of indices) {
        if (allSelected) next.add(idx);
        else next.delete(idx);
      }
      onChangeUnwantedFileIndices(next);
    },
    [onChangeUnwantedFileIndices]
  );

  const handleSelectAll = useCallback(
    () => onChangeUnwantedFileIndices?.(new Set()),
    [onChangeUnwantedFileIndices]
  );

  const handleSelectMatching = useCallback(() => {
    if (!onChangeUnwantedFileIndices) return;
    const next = new Set(unwantedFileIndicesRef.current);
    for (const file of filteredFiles) next.delete(file.index);
    onChangeUnwantedFileIndices(next);
  }, [filteredFiles, onChangeUnwantedFileIndices]);

  const handleDeselectMatching = useCallback(() => {
    if (!onChangeUnwantedFileIndices) return;
    const next = new Set(unwantedFileIndicesRef.current);
    for (const file of filteredFiles) next.add(file.index);
    onChangeUnwantedFileIndices(next);
  }, [filteredFiles, onChangeUnwantedFileIndices]);

  const handleSkipSuspicious = useCallback(() => {
    if (!onChangeUnwantedFileIndices) return;
    const next = new Set(unwantedFileIndicesRef.current);
    for (const idx of suspiciousIndices) next.add(idx);
    onChangeUnwantedFileIndices(next);
  }, [onChangeUnwantedFileIndices, suspiciousIndices]);

  const treeNodes = useMemo(
    () => buildFileTree(filteredFiles, data?.suspicious_files ?? []),
    [data?.suspicious_files, filteredFiles]
  );

  const visibleRows = useMemo<FlatFileTreeRow[]>(
    () => flattenVisibleFileTree(treeNodes, collapsedPaths),
    [treeNodes, collapsedPaths]
  );

  const maxFileSize = useMemo(
    () => filteredFiles.reduce((max, f) => (f.size > max ? f.size : max), 0),
    [filteredFiles]
  );

  const unwantedCountByPath = useMemo(
    () =>
      selectionEnabled && unwantedFileIndices.size > 0
        ? computeUnwantedCountByFolderPath(treeNodes, unwantedFileIndices)
        : EMPTY_COUNT_MAP,
    [selectionEnabled, treeNodes, unwantedFileIndices]
  );

  const renderRow = useCallback(
    (_index: number, row: FlatFileTreeRow) => {
      let checkedState: "checked" | "unchecked" | "indeterminate" = "checked";
      if (selectionEnabled) {
        if (!row.node.isFolder) {
          checkedState =
            typeof row.node.fileIndex === "number" &&
            unwantedFileIndices.has(row.node.fileIndex)
              ? "unchecked"
              : "checked";
        } else {
          const unwantedCount = unwantedCountByPath.get(row.node.path) ?? 0;
          if (unwantedCount === 0) {
            checkedState = "checked";
          } else if (unwantedCount >= row.node.fileCount) {
            checkedState = "unchecked";
          } else {
            checkedState = "indeterminate";
          }
        }
      }
      return (
        <TorrentFileTreeRow
          node={row.node}
          depth={row.depth}
          isCollapsed={row.isCollapsed}
          maxFileSize={maxFileSize}
          onToggleFolder={toggleFolder}
          selectionEnabled={selectionEnabled}
          checkedState={checkedState}
          onToggleSelection={handleToggleSelection}
        />
      );
    },
    [
      handleToggleSelection,
      maxFileSize,
      selectionEnabled,
      toggleFolder,
      unwantedCountByPath,
      unwantedFileIndices,
    ]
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
      <TorrentFilesSummaryHeader data={data} />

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
          {canSelectFiles &&
            " Pre-send file selection is unavailable for truncated file lists."}
        </p>
      )}

      {/* Selective download summary & quick actions */}
      {selectionEnabled && (
        <TorrentFilesSelectionBar
          totalCount={indexedFiles.length}
          selectedCount={selectionStats.selectedCount}
          selectedBytes={selectionStats.selectedBytes}
          hasActiveFilter={
            deferredFileFilter.trim().length > 0 || selectedExt !== null
          }
          matchingCount={filteredFiles.length}
          suspiciousCount={suspiciousIndices.length}
          allSuspiciousSkipped={allSuspiciousSkipped}
          onSelectAll={handleSelectAll}
          onSelectMatching={handleSelectMatching}
          onDeselectMatching={handleDeselectMatching}
          onSkipSuspicious={handleSkipSuspicious}
        />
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
