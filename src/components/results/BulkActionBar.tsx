import { type RefObject, useEffect, useState } from "react";

import {
  Bookmark,
  Copy,
  EyeOff,
  HardDriveDownload,
  Loader2,
  Scale,
} from "lucide-react";

import { BatchRoutingPreviewControl } from "@/components/downloads/BatchRoutingPreviewControl";
import { DiskCapacityBanner } from "@/components/downloads/DiskCapacityBanner";
import { Button } from "@/components/ui/button";
import { ExportMenuButton } from "@/components/ui/export-menu-button";
import { useDownloadFreeSpace } from "@/contexts/DownloadsContext";
import type { DownloadSendResponse } from "@/lib/api";
import { assessDiskCapacity, sumResultBytes } from "@/lib/diskCapacity";
import type {
  BatchSendOverride,
  DownloadRoutingContext,
} from "@/lib/downloadRouting";
import type { JackettSearchResult } from "@/types/search";

interface BulkActionBarProps {
  selectedVisibleResults: JackettSearchResult[];
  batchSending: boolean;
  activeClientName?: string | undefined;
  downloadRouting?: DownloadRoutingContext | undefined;
  freeSpaceBytes?: number | null | undefined;
  compareBtnRef: RefObject<HTMLButtonElement | null>;
  onBulkSendToClient?:
    | ((
        results: JackettSearchResult[],
        batchOverride?: BatchSendOverride
      ) => Promise<DownloadSendResponse | null> | void)
    | undefined;
  onOpenCompare: () => void;
  onBulkCopyMagnets?: ((results: JackettSearchResult[]) => void) | undefined;
  onExportMagnetsTxt?: ((results: JackettSearchResult[]) => void) | undefined;
  onExportCsv?: ((results: JackettSearchResult[]) => void) | undefined;
  onExportJson?: ((results: JackettSearchResult[]) => void) | undefined;
  onSaveMany?: ((results: JackettSearchResult[]) => number) | undefined;
  onHideMany?: ((results: JackettSearchResult[]) => void) | undefined;
  onClearSelection: () => void;
  announcePolite: (message: string) => void;
}

export function BulkActionBar({
  selectedVisibleResults,
  batchSending,
  activeClientName,
  downloadRouting,
  freeSpaceBytes: freeSpaceBytesProp,
  compareBtnRef,
  onBulkSendToClient,
  onOpenCompare,
  onBulkCopyMagnets,
  onExportMagnetsTxt,
  onExportCsv,
  onExportJson,
  onSaveMany,
  onHideMany,
  onClearSelection,
  announcePolite,
}: BulkActionBarProps) {
  const [batchOverride, setBatchOverride] = useState<
    BatchSendOverride | undefined
  >(undefined);
  const [confirmingLowSpace, setConfirmingLowSpace] = useState(false);
  const contextFreeSpace = useDownloadFreeSpace();
  const selectedVisibleCount = selectedVisibleResults.length;
  const activeClientId = downloadRouting?.activeClient.id;
  const resolvedFreeSpace =
    freeSpaceBytesProp !== undefined
      ? freeSpaceBytesProp
      : (contextFreeSpace ??
        downloadRouting?.activeClient.free_space_bytes ??
        null);
  const totalRequiredBytes = sumResultBytes(selectedVisibleResults);
  const capacityAssessment = assessDiskCapacity(
    totalRequiredBytes,
    resolvedFreeSpace
  );

  useEffect(() => {
    if (selectedVisibleCount === 0) {
      setBatchOverride(undefined);
    }
    setConfirmingLowSpace(false);
  }, [selectedVisibleCount, totalRequiredBytes]);

  useEffect(() => {
    setBatchOverride(undefined);
    setConfirmingLowSpace(false);
  }, [activeClientId]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (selectedVisibleCount > 0) {
      root.classList.add("has-sticky-bulk-bar");
      root.style.setProperty("--sticky-bar-height", "5rem");
    } else {
      root.classList.remove("has-sticky-bulk-bar");
      root.style.removeProperty("--sticky-bar-height");
    }
    return () => {
      root.classList.remove("has-sticky-bulk-bar");
      root.style.removeProperty("--sticky-bar-height");
    };
  }, [selectedVisibleCount]);

  if (selectedVisibleCount === 0) return null;

  return (
    <div
      role="region"
      aria-label="Bulk selection actions"
      className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-2.5 border-t border-primary/30 bg-background/95 backdrop-blur-sm px-4 py-3 shadow-lg"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-foreground font-mono tabular-nums">
          {selectedVisibleCount} selected
        </span>
        {onBulkSendToClient && downloadRouting && (
          <BatchRoutingPreviewControl
            results={selectedVisibleResults}
            activeClient={downloadRouting.activeClient}
            prefs={downloadRouting.prefs}
            routingRules={downloadRouting.routingRules}
            batchOverride={batchOverride}
            onBatchOverrideChange={setBatchOverride}
            align="left"
          />
        )}
        {onBulkSendToClient && (
          <DiskCapacityBanner assessment={capacityAssessment} compact />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {onBulkSendToClient && (
          <>
            <Button
              type="button"
              variant={confirmingLowSpace ? "destructive" : "default"}
              size="sm"
              pending={batchSending}
              className="rounded-full h-8 px-3.5 text-xs font-semibold"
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
                  void onBulkSendToClient(
                    selectedVisibleResults,
                    batchOverride
                  );
                } else {
                  void onBulkSendToClient(selectedVisibleResults);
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
                ? `Sending ${selectedVisibleCount} to ${activeClientName ?? "client"}...`
                : confirmingLowSpace
                  ? `Confirm send anyway (${selectedVisibleCount})`
                  : `Send ${selectedVisibleCount} to ${activeClientName ?? "client"}`}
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
          </>
        )}
        {selectedVisibleCount >= 2 && (
          <Button
            ref={compareBtnRef}
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full h-8 px-3.5 text-xs font-semibold"
            onClick={onOpenCompare}
          >
            <Scale className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
            Compare
          </Button>
        )}
        {onBulkCopyMagnets && (
          <Button
            type="button"
            variant={onBulkSendToClient ? "outline" : "default"}
            size="sm"
            className="rounded-full h-8 px-3.5 text-xs font-semibold"
            onClick={() => onBulkCopyMagnets(selectedVisibleResults)}
          >
            <Copy className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
            Copy magnets
          </Button>
        )}
        {(onExportMagnetsTxt || onExportCsv || onExportJson) && (
          <ExportMenuButton
            onExportTxt={
              onExportMagnetsTxt
                ? () => onExportMagnetsTxt(selectedVisibleResults)
                : undefined
            }
            onExportCsv={() => {
              if (onExportCsv) {
                onExportCsv(selectedVisibleResults);
                return;
              }
              void import("@/lib/structuredExport").then((m) =>
                m.exportResultsCsv(selectedVisibleResults)
              );
            }}
            onExportJson={() => {
              if (onExportJson) {
                onExportJson(selectedVisibleResults);
                return;
              }
              void import("@/lib/structuredExport").then((m) =>
                m.exportResultsJson(selectedVisibleResults)
              );
            }}
            placement="top"
            align="right"
          />
        )}
        {onSaveMany && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full h-8 px-3.5 text-xs font-semibold"
            onClick={() => {
              const added = onSaveMany(selectedVisibleResults);
              announcePolite(`Saved ${added} torrent${added === 1 ? "" : "s"}`);
            }}
          >
            <Bookmark className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
            Save selected
          </Button>
        )}
        {onHideMany && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full h-8 px-3.5 text-xs font-semibold"
            onClick={() => {
              onHideMany(selectedVisibleResults);
              onClearSelection();
            }}
          >
            <EyeOff className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
            Hide selected
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="rounded-full h-8 px-3 text-xs font-semibold text-muted-foreground hover:text-destructive"
          onClick={onClearSelection}
        >
          Clear selection
        </Button>
      </div>
    </div>
  );
}
