import { memo } from "react";

import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  File as FileIcon,
  Folder,
  FolderOpen,
} from "lucide-react";

import { SelectionCheckbox } from "@/components/ui/selection-checkbox";
import { StatusIndicator } from "@/components/ui/status-indicator";
import { type FileTreeNode, formatBytesCompact } from "@/lib/torrentInspectApi";

export interface TorrentFileTreeRowProps {
  node: FileTreeNode;
  depth: number;
  isCollapsed: boolean;
  maxFileSize: number;
  onToggleFolder: (path: string) => void;
  selectionEnabled?: boolean;
  checkedState?: "checked" | "unchecked" | "indeterminate";
  onToggleSelection?: (node: FileTreeNode) => void;
}

export const TorrentFileTreeRow = memo(function TorrentFileTreeRow({
  node,
  depth,
  isCollapsed,
  maxFileSize,
  onToggleFolder,
  selectionEnabled = false,
  checkedState = "checked",
  onToggleSelection,
}: TorrentFileTreeRowProps) {
  const barPct =
    maxFileSize > 0
      ? Math.max(2, Math.min(100, Math.round((node.size / maxFileSize) * 100)))
      : 0;

  if (node.isFolder) {
    return (
      <div className="py-0.5">
        <div
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
          className="w-full flex items-center gap-1.5 py-1.5 pr-2 rounded-md hover:bg-muted/60 text-left text-xs font-semibold text-foreground transition-colors"
        >
          {selectionEnabled && onToggleSelection && (
            <SelectionCheckbox
              checked={checkedState === "checked"}
              indeterminate={checkedState === "indeterminate"}
              ariaLabel={`Select folder ${node.name}`}
              onChange={() => onToggleSelection(node)}
              className="shrink-0"
              inputClassName="h-3.5 w-3.5"
            />
          )}
          <button
            type="button"
            onClick={() => onToggleFolder(node.path)}
            aria-expanded={!isCollapsed}
            className="flex-1 min-w-0 min-h-6 flex items-center gap-1.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-transparent focus-visible:ring-2 focus-visible:ring-ring rounded"
          >
            {isCollapsed ? (
              <ChevronRight
                className="h-3.5 w-3.5 text-muted-foreground shrink-0"
                aria-hidden="true"
              />
            ) : (
              <ChevronDown
                className="h-3.5 w-3.5 text-muted-foreground shrink-0"
                aria-hidden="true"
              />
            )}
            {isCollapsed ? (
              <Folder
                className="h-3.5 w-3.5 text-primary/80 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <FolderOpen
                className="h-3.5 w-3.5 text-primary shrink-0"
                aria-hidden="true"
              />
            )}
            <span className="truncate flex-1" title={node.name}>
              {node.name}
            </span>
            {node.isSuspicious && (
              <>
                <AlertTriangle
                  className="h-3 w-3 text-destructive shrink-0"
                  aria-hidden="true"
                />
                <span className="sr-only">Contains suspicious files</span>
              </>
            )}
            <span className="text-[10px] font-mono text-muted-foreground shrink-0 tabular-nums">
              {node.fileCount} · {formatBytesCompact(node.size)}
            </span>
          </button>
        </div>
      </div>
    );
  }

  const isUnchecked = selectionEnabled && checkedState === "unchecked";

  return (
    <div className="py-0.5">
      <div
        style={{
          paddingLeft: `${depth * 14 + (selectionEnabled ? 12 : 24)}px`,
        }}
        className={`py-1.5 pr-2 rounded-md text-xs space-y-1 ${
          node.isSuspicious
            ? "bg-destructive/10 border border-destructive/30 text-destructive"
            : "hover:bg-muted/40 text-foreground/90"
        }`}
      >
        <div className="flex items-center gap-1.5">
          {selectionEnabled && onToggleSelection && (
            <SelectionCheckbox
              checked={checkedState === "checked"}
              ariaLabel={`Select file ${node.name}`}
              onChange={() => onToggleSelection(node)}
              className="shrink-0"
              inputClassName="h-3.5 w-3.5"
            />
          )}
          {node.isSuspicious ? (
            <AlertTriangle
              className="h-3.5 w-3.5 text-destructive shrink-0"
              aria-hidden="true"
            />
          ) : (
            <FileIcon
              className="h-3.5 w-3.5 text-muted-foreground shrink-0"
              aria-hidden="true"
            />
          )}
          <span
            className={`truncate flex-1 font-mono text-[11px] ${
              isUnchecked ? "line-through text-muted-foreground" : ""
            }`}
            title={node.path}
          >
            {node.name}
          </span>
          {node.isSuspicious && (
            <StatusIndicator
              tone="danger"
              label="Suspicious"
              className="text-[10px] px-1.5 py-0 shrink-0"
            />
          )}
          <span className="text-[10px] font-mono text-muted-foreground shrink-0 tabular-nums">
            {formatBytesCompact(node.size)}
          </span>
        </div>
        <div className="h-1 w-full rounded-full bg-secondary overflow-hidden">
          <div
            className={`h-full rounded-full ${
              node.isSuspicious ? "bg-destructive" : "bg-progress-proportion"
            }`}
            style={{ width: `${barPct}%` }}
          />
        </div>
      </div>
    </div>
  );
});
