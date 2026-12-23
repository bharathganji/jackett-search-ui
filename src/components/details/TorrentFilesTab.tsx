import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from "react";

import { Search } from "lucide-react";
import { Virtuoso } from "react-virtuoso";

import { Input } from "@/components/ui/input";
import {
  type FlatFileTreeRow,
  type TorrentInspectResponse,
  buildFileTree,
  computeUnwantedCountByFolderPath,
  flattenVisibleFileTree,
  normalizeExtensionKey,
} from "@/lib/torrentInspectApi";

import { TorrentFileTreeRow } from "./TorrentFileTreeRow";
import { TorrentFilesSelectionBar } from "./TorrentFilesSelectionBar";
import { TorrentFilesStatusPanel } from "./TorrentFilesStatusPanel";
import { TorrentFilesSummaryHeader } from "./TorrentFilesSummaryHeader";
import { useTorrentFileSelection } from "./useTorrentFileSelection";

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

  const {
    indexedFiles,
    filteredFiles,
    selectionEnabled,
    suspiciousIndices,
    selectionStats,
    allSuspiciousSkipped,
    handleToggleSelection,
    handleSelectAll,
    handleSelectMatching,
    handleDeselectMatching,
    handleSkipSuspicious,
  } = useTorrentFileSelection({
    data,
    deferredFileFilter,
    selectedExt,
    canSelectFiles,
    unwantedFileIndices,
    onChangeUnwantedFileIndices,
  });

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

  if (!hasTorrentLink || loading || error || data?.source === "magnet") {
    return (
      <TorrentFilesStatusPanel
        hasTorrentLink={hasTorrentLink}
        loading={loading}
        error={error}
        data={data}
        fallbackTitle={fallbackTitle}
        fallbackInfoHash={fallbackInfoHash}
        onRetry={onRetry}
      />
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-3.5">
      <TorrentFilesSummaryHeader data={data} />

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
                : "bg-secondary/40 text-muted-foreground border-control-border hover:text-foreground"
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
                    : "bg-secondary/40 text-muted-foreground border-control-border hover:text-foreground"
                }`}
              >
                {ext.extension} ({ext.count})
              </button>
            );
          })}
        </div>
      )}

      {data.truncated && (
        <p className="text-[11px] text-muted-foreground bg-muted/40 rounded-lg px-2.5 py-1.5 border border-border/50">
          Showing first {data.files.length} of {data.total_files} files.
          {canSelectFiles &&
            " Pre-send file selection is unavailable for truncated file lists."}
        </p>
      )}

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
