import { type RefObject, Suspense, lazy, useEffect, useState } from "react";

import { Copy, HardDriveDownload, Loader2, Scale, Trash2 } from "lucide-react";

import { DiskCapacityBanner } from "@/components/downloads/DiskCapacityBanner";
import { Button } from "@/components/ui/button";
import { ExportMenuButton } from "@/components/ui/export-menu-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useDownloadFreeSpace } from "@/contexts/DownloadsContext";
import type { SavedTorrent } from "@/hooks/useSavedTorrents";
import type { DownloadSendResponse } from "@/lib/api";
import { assessDiskCapacity, sumResultBytes } from "@/lib/diskCapacity";
import type {
  BatchSendOverride,
  DownloadRoutingContext,
} from "@/lib/downloadRouting";
import { getResultKey } from "@/lib/searchUtils";
import type { JackettSearchResult } from "@/types/search";

const BatchRoutingPreviewControl = lazy(() =>
  import("@/components/downloads/BatchRoutingPreviewControl").then((m) => ({
    default: m.BatchRoutingPreviewControl,
  }))
);

export type SavedSortMode = "newest" | "seeders" | "size" | "title";

interface SavedTorrentsToolbarProps {
  totalCount: number;
  visibleTorrents: SavedTorrent[];
  collections: string[];
  searchText: string;
  onSearchTextChange: (value: string) => void;
  sortMode: SavedSortMode;
  onSortModeChange: (value: SavedSortMode) => void;
  selectedCollection: string | null;
  onSelectCollection: (value: string | null) => void;
  batchOverride: BatchSendOverride | undefined;
  onBatchOverrideChange: (value: BatchSendOverride | undefined) => void;
  onBulkSendToClient?:
    | ((
        results: JackettSearchResult[],
        batchOverride?: BatchSendOverride
      ) => Promise<DownloadSendResponse | null> | void)
    | undefined;
  activeClientName?: string | undefined;
  downloadRouting?: DownloadRoutingContext | undefined;
  freeSpaceBytes?: number | null | undefined;
  sentKeys?: Set<string> | undefined;
  batchSending: boolean;
  compareBtnRef: RefObject<HTMLButtonElement | null>;
  onOpenCompare: () => void;
  onCopyAllMagnets: (items: JackettSearchResult[]) => void;
  onExportTxt: (items: JackettSearchResult[], filename?: string) => void;
  onExportCsv?:
    ((items: JackettSearchResult[], filename?: string) => void) | undefined;
  onExportJson?:
    ((items: JackettSearchResult[], filename?: string) => void) | undefined;
  onClearAll: () => void;
}

export function SavedTorrentsToolbar({
  totalCount,
  visibleTorrents,
  collections,
  searchText,
  onSearchTextChange,
  sortMode,
  onSortModeChange,
  selectedCollection,
  onSelectCollection,
  batchOverride,
  onBatchOverrideChange,
  onBulkSendToClient,
  activeClientName,
  downloadRouting,
  freeSpaceBytes: freeSpaceBytesProp,
  sentKeys,
  batchSending,
  compareBtnRef,
  onOpenCompare,
  onCopyAllMagnets,
  onExportTxt,
  onExportCsv,
  onExportJson,
  onClearAll,
}: SavedTorrentsToolbarProps) {
  const [confirmingLowSpace, setConfirmingLowSpace] = useState(false);
  const contextFreeSpace = useDownloadFreeSpace();
  const activeClientId = downloadRouting?.activeClient.id;

  const unsent = sentKeys
    ? visibleTorrents.filter((item) => !sentKeys.has(getResultKey(item)))
    : visibleTorrents;
  const targets = unsent.length > 0 ? unsent : visibleTorrents;
  const resolvedFreeSpace =
    freeSpaceBytesProp !== undefined
      ? freeSpaceBytesProp
      : (contextFreeSpace ??
        downloadRouting?.activeClient.free_space_bytes ??
        null);
  const requiredBytes = sumResultBytes(targets);
  const capacityAssessment = assessDiskCapacity(
    requiredBytes,
    resolvedFreeSpace
  );

  useEffect(() => {
    setConfirmingLowSpace(false);
  }, [activeClientId, targets.length, requiredBytes]);

  return (
    <div className="space-y-2.5 px-5 py-3 border-b border-border/40 bg-secondary/20">
      <div className="flex flex-wrap items-center gap-2">
        {onBulkSendToClient && (
          <>
            <Button
              type="button"
              variant={confirmingLowSpace ? "destructive" : "default"}
              size="sm"
              pending={batchSending}
              ariaDisabled={visibleTorrents.length === 0}
              className="rounded-full h-8 px-3 text-xs font-semibold"
              onClick={() => {
                if (
                  capacityAssessment.requiresConfirmation &&
                  !confirmingLowSpace
                ) {
                  setConfirmingLowSpace(true);
                  return;
                }
                setConfirmingLowSpace(false);
                if (batchOverride) {
                  void onBulkSendToClient(targets, batchOverride);
                } else {
                  void onBulkSendToClient(targets);
                }
              }}
            >
              {batchSending ? (
                <Loader2
                  className="h-3.5 w-3.5 mr-1.5 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <HardDriveDownload
                  className="h-3.5 w-3.5 mr-1.5"
                  aria-hidden="true"
                />
              )}
              {batchSending
                ? `Sending to ${activeClientName ?? "client"}...`
                : confirmingLowSpace
                  ? "Confirm send anyway"
                  : `Send all to ${activeClientName ?? "client"}`}
            </Button>
            {confirmingLowSpace && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full h-8 px-3 text-xs font-semibold"
                onClick={() => setConfirmingLowSpace(false)}
              >
                Cancel
              </Button>
            )}
            {downloadRouting && visibleTorrents.length > 0 && (
              <Suspense fallback={null}>
                <BatchRoutingPreviewControl
                  results={visibleTorrents}
                  activeClient={downloadRouting.activeClient}
                  prefs={downloadRouting.prefs}
                  routingRules={downloadRouting.routingRules}
                  batchOverride={batchOverride}
                  onBatchOverrideChange={onBatchOverrideChange}
                  align="left"
                  placement="auto"
                />
              </Suspense>
            )}
            {visibleTorrents.length > 0 && (
              <DiskCapacityBanner assessment={capacityAssessment} compact />
            )}
          </>
        )}
        {visibleTorrents.length >= 2 && (
          <Button
            ref={compareBtnRef}
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full h-8 px-3 text-xs font-semibold"
            onClick={onOpenCompare}
          >
            <Scale className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
            Compare
          </Button>
        )}
        <Button
          type="button"
          variant={onBulkSendToClient ? "outline" : "default"}
          size="sm"
          className="rounded-full h-8 px-3 text-xs font-semibold"
          onClick={() => onCopyAllMagnets(visibleTorrents)}
        >
          <Copy className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
          Copy all magnets
        </Button>
        <ExportMenuButton
          disabled={visibleTorrents.length === 0}
          onExportTxt={() =>
            onExportTxt(visibleTorrents, "jackett-saved-magnets.txt")
          }
          onExportCsv={() => {
            if (onExportCsv) {
              onExportCsv(visibleTorrents, "jackett-saved-results.csv");
              return;
            }
            void import("@/lib/structuredExport").then((m) =>
              m.exportResultsCsv(visibleTorrents, "jackett-saved-results.csv")
            );
          }}
          onExportJson={() => {
            if (onExportJson) {
              onExportJson(visibleTorrents, "jackett-saved-results.json");
              return;
            }
            void import("@/lib/structuredExport").then((m) =>
              m.exportResultsJson(visibleTorrents, "jackett-saved-results.json")
            );
          }}
          placement="bottom"
          align="left"
        />
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="rounded-full h-8 px-3 text-xs font-semibold text-destructive hover:bg-destructive/10 ml-auto"
          onClick={onClearAll}
        >
          <Trash2 className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
          Clear all
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <Input
          size="sm"
          placeholder="Filter saved torrents..."
          aria-label="Filter saved torrents"
          value={searchText}
          onChange={(e) => onSearchTextChange(e.target.value)}
          className="flex-1"
        />
        <Select
          size="sm"
          aria-label="Sort saved torrents"
          value={sortMode}
          onChange={(e) => onSortModeChange(e.target.value as SavedSortMode)}
          className="px-2"
        >
          <option value="newest">Newest</option>
          <option value="seeders">Most seeds</option>
          <option value="size">Largest</option>
          <option value="title">Title A–Z</option>
        </Select>
      </div>

      {collections.length > 0 && (
        <div
          role="group"
          aria-label="Filter by collection"
          className="flex flex-wrap items-center gap-1"
        >
          <button
            type="button"
            aria-pressed={selectedCollection === null}
            onClick={() => onSelectCollection(null)}
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border transition-colors ${
              selectedCollection === null
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground border-control-border hover:text-foreground"
            }`}
          >
            All ({totalCount})
          </button>
          {collections.map((col) => (
            <button
              key={col}
              type="button"
              aria-pressed={selectedCollection === col}
              onClick={() =>
                onSelectCollection(selectedCollection === col ? null : col)
              }
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold border transition-colors ${
                selectedCollection === col
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground border-control-border hover:text-foreground"
              }`}
            >
              {col}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
