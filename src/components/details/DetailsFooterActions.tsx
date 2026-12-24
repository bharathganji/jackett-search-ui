import { useEffect, useState } from "react";

import {
  Bookmark,
  Check,
  Copy,
  Download,
  ExternalLink,
  HardDriveDownload,
  Loader2,
  Magnet,
} from "lucide-react";

import { DiskCapacityBanner } from "@/components/downloads/DiskCapacityBanner";
import { SingleSendDestinationControl } from "@/components/downloads/SendDestinationOverride";
import { Button } from "@/components/ui/button";
import { useDownloadFreeSpace } from "@/contexts/DownloadsContext";
import { assessDiskCapacity } from "@/lib/diskCapacity";
import type {
  DownloadRoutingContext,
  DownloadSendOverride,
} from "@/lib/downloadRouting";
import { convertMinSeedTimeSecondsToMinutes } from "@/lib/torrentLimits";
import type { JackettSearchResult } from "@/types/search";

export interface SelectedFilesSummary {
  selectedCount: number;
  totalCount: number;
  selectedBytes?: number | undefined;
  unwantedIndices: number[];
}

function buildInitialSendOverride(
  mirror: JackettSearchResult
): DownloadSendOverride | undefined {
  const ratio =
    typeof mirror.MinimumRatio === "number" &&
    Number.isFinite(mirror.MinimumRatio) &&
    mirror.MinimumRatio > 0
      ? mirror.MinimumRatio
      : undefined;
  const seedMinutes = convertMinSeedTimeSecondsToMinutes(
    mirror.MinimumSeedTime
  );
  if (ratio === undefined && seedMinutes === null) return undefined;
  return {
    ...(ratio !== undefined ? { ratioLimit: ratio } : {}),
    ...(seedMinutes !== null ? { seedingTimeLimit: seedMinutes } : {}),
  };
}

export interface DetailsFooterActionsProps {
  result: JackettSearchResult;
  activeMirror: JackettSearchResult;
  magnetUri: string | null;
  proxiedDownloadLink: string | null;
  safeDetailsUrl: string;
  canSend: boolean;
  isSending: boolean;
  isSent: boolean;
  copiedMagnet: boolean;
  isSaved: boolean;
  activeClientName?: string | undefined;
  downloadRouting?: DownloadRoutingContext | undefined;
  freeSpaceBytes?: number | null | undefined;
  selectedFilesSummary?: SelectedFilesSummary | undefined;
  onSendToClient?:
    | ((
        result: JackettSearchResult,
        keyOverride?: string,
        sendOverride?: DownloadSendOverride
      ) => void)
    | undefined;
  onCopyMagnet: (magnetUri: string) => void;
  onToggleSave: (result: JackettSearchResult) => void;
}

export function DetailsFooterActions({
  result,
  activeMirror,
  magnetUri,
  proxiedDownloadLink,
  safeDetailsUrl,
  canSend,
  isSending,
  isSent,
  copiedMagnet,
  isSaved,
  activeClientName,
  downloadRouting,
  freeSpaceBytes: freeSpaceBytesProp,
  selectedFilesSummary,
  onSendToClient,
  onCopyMagnet,
  onToggleSave,
}: DetailsFooterActionsProps) {
  const [sendOverride, setSendOverride] = useState<
    DownloadSendOverride | undefined
  >(() => buildInitialSendOverride(activeMirror));
  const [confirmingLowSpace, setConfirmingLowSpace] = useState(false);
  const contextFreeSpace = useDownloadFreeSpace();
  const activeClientId = downloadRouting?.activeClient.id;
  const resolvedFreeSpace =
    freeSpaceBytesProp !== undefined
      ? freeSpaceBytesProp
      : (contextFreeSpace ??
        downloadRouting?.activeClient.free_space_bytes ??
        null);
  const mirrorSizeBytes =
    typeof activeMirror.Size === "number"
      ? activeMirror.Size
      : typeof activeMirror.Size === "string"
        ? Number(activeMirror.Size) || 0
        : 0;
  const requiredBytes =
    selectedFilesSummary?.selectedBytes !== undefined
      ? selectedFilesSummary.selectedBytes
      : mirrorSizeBytes;
  const capacityAssessment = assessDiskCapacity(
    requiredBytes,
    resolvedFreeSpace
  );

  useEffect(() => {
    setSendOverride(buildInitialSendOverride(activeMirror));
    setConfirmingLowSpace(false);
  }, [activeMirror, activeClientId]);

  useEffect(() => {
    setConfirmingLowSpace(false);
  }, [requiredBytes]);

  const noFilesSelected =
    selectedFilesSummary !== undefined &&
    selectedFilesSummary.selectedCount === 0;
  const isSubsetSelected =
    selectedFilesSummary !== undefined &&
    selectedFilesSummary.selectedCount > 0 &&
    selectedFilesSummary.selectedCount < selectedFilesSummary.totalCount;

  const handleSendClick = () => {
    if (!onSendToClient || noFilesSelected) return;
    if (
      !isSent &&
      capacityAssessment.requiresConfirmation &&
      !confirmingLowSpace
    ) {
      setConfirmingLowSpace(true);
      return;
    }
    setConfirmingLowSpace(false);
    const unwanted =
      selectedFilesSummary && selectedFilesSummary.unwantedIndices.length > 0
        ? selectedFilesSummary.unwantedIndices
        : undefined;
    if (sendOverride || unwanted) {
      onSendToClient(activeMirror, undefined, {
        ...sendOverride,
        ...(unwanted ? { unwantedFileIndices: unwanted } : {}),
      });
    } else {
      onSendToClient(activeMirror);
    }
  };

  const clientLabel = activeClientName ?? "download client";
  const sendButtonLabel = isSent
    ? `Queued in ${clientLabel}`
    : noFilesSelected
      ? "Select at least 1 file"
      : confirmingLowSpace
        ? `Confirm send anyway to ${clientLabel}`
        : isSubsetSelected
          ? `Send ${selectedFilesSummary.selectedCount} of ${selectedFilesSummary.totalCount} files to ${clientLabel}`
          : `Send to ${clientLabel}`;

  return (
    <div className="p-4 border-t border-border/60 bg-secondary/10 space-y-2">
      {canSend && onSendToClient && (
        <div className="space-y-1.5">
          {downloadRouting && (
            <SingleSendDestinationControl
              result={activeMirror}
              activeClient={downloadRouting.activeClient}
              prefs={downloadRouting.prefs}
              routingRules={downloadRouting.routingRules}
              override={sendOverride}
              onOverrideChange={setSendOverride}
            />
          )}
          {!isSent && <DiskCapacityBanner assessment={capacityAssessment} />}
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant={
                isSent
                  ? "success"
                  : confirmingLowSpace
                    ? "destructive"
                    : "default"
              }
              size="sm"
              pending={isSending}
              ariaDisabled={noFilesSelected}
              className="flex-1 rounded-full h-10 font-semibold"
              onClick={handleSendClick}
            >
              {isSending ? (
                <Loader2
                  className="h-4 w-4 mr-1.5 animate-spin"
                  aria-hidden="true"
                />
              ) : isSent ? (
                <Check className="h-4 w-4 mr-1.5" aria-hidden="true" />
              ) : (
                <HardDriveDownload
                  className="h-4 w-4 mr-1.5"
                  aria-hidden="true"
                />
              )}
              {sendButtonLabel}
            </Button>
            {confirmingLowSpace && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full h-10 px-3.5 text-xs font-semibold shrink-0"
                onClick={() => setConfirmingLowSpace(false)}
              >
                Cancel
              </Button>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {magnetUri && (
          <>
            <Button
              type="button"
              variant={canSend ? "outline" : "default"}
              size="sm"
              className="flex-1 min-w-[120px] rounded-full h-10 font-semibold"
              onClick={() => onCopyMagnet(magnetUri)}
            >
              {copiedMagnet ? (
                <>
                  <Check className="h-4 w-4 mr-1.5" aria-hidden="true" />
                  Copied Magnet
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 mr-1.5" aria-hidden="true" />
                  Copy Magnet
                </>
              )}
            </Button>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="flex-1 min-w-[120px] rounded-full h-10 font-semibold"
            >
              <a href={magnetUri}>
                <Magnet className="h-4 w-4 mr-1.5" aria-hidden="true" />
                Open Magnet
              </a>
            </Button>
          </>
        )}

        {proxiedDownloadLink && (
          <Button
            asChild
            variant={magnetUri || canSend ? "outline" : "default"}
            size="sm"
            className="flex-1 min-w-[140px] rounded-full h-10 font-semibold"
          >
            <a href={proxiedDownloadLink} download>
              <Download className="h-4 w-4 mr-1.5" aria-hidden="true" />
              Download .torrent
            </a>
          </Button>
        )}
      </div>

      <div className="flex gap-2">
        {safeDetailsUrl !== "#" && (
          <Button
            asChild
            variant="outline"
            size="sm"
            className="flex-1 rounded-full h-9 text-xs font-semibold"
          >
            <a href={safeDetailsUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" />
              Open Source
            </a>
          </Button>
        )}

        <Button
          type="button"
          variant={isSaved ? "secondary" : "outline"}
          size="sm"
          aria-pressed={isSaved}
          className="flex-1 rounded-full h-9 text-xs font-semibold"
          onClick={() => onToggleSave(result)}
        >
          <Bookmark
            className={`h-3.5 w-3.5 mr-1.5 ${isSaved ? "fill-current text-primary" : ""}`}
            aria-hidden="true"
          />
          {isSaved ? "Saved" : "Save"}
        </Button>
      </div>
    </div>
  );
}
