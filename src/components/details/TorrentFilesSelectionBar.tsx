import { AlertTriangle, CheckSquare, Square } from "lucide-react";

import { Button } from "@/components/ui/button";
import { LiveStatusRegion } from "@/components/ui/live-status-region";
import { formatBytesCompact } from "@/lib/torrentInspectApi";

export interface TorrentFilesSelectionBarProps {
  totalCount: number;
  selectedCount: number;
  selectedBytes: number;
  hasActiveFilter: boolean;
  matchingCount: number;
  suspiciousCount: number;
  allSuspiciousSkipped: boolean;
  onSelectAll: () => void;
  onSelectMatching: () => void;
  onDeselectMatching: () => void;
  onSkipSuspicious: () => void;
}

export function TorrentFilesSelectionBar({
  totalCount,
  selectedCount,
  selectedBytes,
  hasActiveFilter,
  matchingCount,
  suspiciousCount,
  allSuspiciousSkipped,
  onSelectAll,
  onSelectMatching,
  onDeselectMatching,
  onSkipSuspicious,
}: TorrentFilesSelectionBarProps) {
  const isSubset = selectedCount < totalCount;

  return (
    <div
      role="region"
      aria-label="File selection summary"
      className="rounded-xl border border-border/60 bg-secondary/20 px-3 py-2 space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <LiveStatusRegion
          as="span"
          className="font-medium text-foreground tabular-nums"
        >
          {selectedCount} of {totalCount} files selected{" "}
          <span className="text-muted-foreground font-mono text-[11px]">
            ({formatBytesCompact(selectedBytes)})
          </span>
        </LiveStatusRegion>
        {selectedCount === 0 && (
          <span
            role="alert"
            className="text-[11px] font-medium text-destructive"
          >
            Select at least 1 file to send
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {isSubset && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onSelectAll}
            className="h-7 px-2 text-[11px] rounded-md"
          >
            <CheckSquare className="h-3 w-3 mr-1" aria-hidden="true" />
            Select all
          </Button>
        )}

        {hasActiveFilter && matchingCount > 0 && (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onSelectMatching}
              className="h-7 px-2 text-[11px] rounded-md"
            >
              <CheckSquare className="h-3 w-3 mr-1" aria-hidden="true" />
              Select matching ({matchingCount})
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onDeselectMatching}
              className="h-7 px-2 text-[11px] rounded-md"
            >
              <Square className="h-3 w-3 mr-1" aria-hidden="true" />
              Deselect matching
            </Button>
          </>
        )}

        {suspiciousCount > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={allSuspiciousSkipped}
            onClick={onSkipSuspicious}
            className="h-7 px-2 text-[11px] rounded-md text-destructive border-control-border-destructive hover:bg-destructive/10"
          >
            <AlertTriangle className="h-3 w-3 mr-1" aria-hidden="true" />
            {allSuspiciousSkipped
              ? `Suspicious skipped (${suspiciousCount})`
              : `Skip suspicious (${suspiciousCount})`}
          </Button>
        )}
      </div>
    </div>
  );
}
