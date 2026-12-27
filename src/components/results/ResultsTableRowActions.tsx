import { memo } from "react";

import {
  Bookmark,
  Check,
  HardDriveDownload,
  Loader2,
  Magnet,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { ToggleButton } from "@/components/ui/toggle-button";
import type { JackettSearchResult } from "@/types/search";

import { DownloadLinkIcon } from "./DownloadLinkIcon";

export interface ResultsTableRowActionsProps {
  result: JackettSearchResult;
  rowId: string;
  cellPy: string;
  magnetUri: string | null;
  downloadUrl: string | null;
  proxiedDownloadUrl: string | null;
  isMagnetCopied: boolean;
  onCopy: (type: "magnet" | "source", content: string, id: string) => void;
  canSend: boolean;
  onSendToClient?: ((result: JackettSearchResult) => void) | undefined;
  activeClientName?: string | undefined;
  isSendingToClient: boolean;
  isSentToClient: boolean;
  isSaved: boolean;
  onToggleSave?: ((result: JackettSearchResult) => void) | undefined;
}

export const ResultsTableRowActions = memo(function ResultsTableRowActions({
  result,
  rowId,
  cellPy,
  magnetUri,
  downloadUrl,
  proxiedDownloadUrl,
  isMagnetCopied,
  onCopy,
  canSend,
  onSendToClient,
  activeClientName,
  isSendingToClient,
  isSentToClient,
  isSaved,
  onToggleSave,
}: Readonly<ResultsTableRowActionsProps>) {
  return (
    <td className={`w-[13%] ${cellPy} px-1 align-middle text-center`}>
      <div className="flex items-center justify-center gap-1">
        {canSend && onSendToClient && (
          <Button
            type="button"
            variant="secondary"
            size="icon"
            pending={isSendingToClient}
            aria-label={
              isSentToClient
                ? `Sent ${result.Title} to ${activeClientName ?? "download client"}`
                : `Send ${result.Title} to ${activeClientName ?? "download client"}`
            }
            title={
              isSentToClient
                ? `Queued in ${activeClientName ?? "download client"}`
                : `Send to ${activeClientName ?? "download client"}`
            }
            className={`h-8 w-8 rounded-full transition-all duration-200 shadow-sm border ${
              isSentToClient
                ? "bg-badge-success-soft border-control-border-success text-badge-success-soft-foreground"
                : "bg-badge-primary-soft border-badge-primary-soft-border text-badge-primary-soft-foreground hover:scale-110 hover:bg-primary hover:text-primary-foreground"
            }`}
            onClick={() => onSendToClient(result)}
          >
            {isSendingToClient ? (
              <Loader2
                className="h-3.5 w-3.5 animate-spin"
                aria-hidden="true"
              />
            ) : isSentToClient ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <HardDriveDownload className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </Button>
        )}

        {magnetUri ? (
          <>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label={
                isMagnetCopied
                  ? "Magnet link copied to clipboard"
                  : `Copy magnet link for ${result.Title}`
              }
              title="Copy magnet link"
              className={`h-8 w-8 rounded-full transition-all duration-200 shadow-sm border ${
                isMagnetCopied
                  ? "bg-badge-success-soft border-control-border-success text-badge-success-soft-foreground scale-105"
                  : "bg-background border-control-border hover:scale-110 hover:bg-primary hover:text-primary-foreground"
              }`}
              onClick={() => onCopy("magnet", magnetUri, rowId)}
            >
              {isMagnetCopied ? (
                <Check
                  className="h-3.5 w-3.5 animate-in zoom-in-50 duration-200"
                  aria-hidden="true"
                />
              ) : (
                <DownloadLinkIcon link={magnetUri} />
              )}
            </Button>
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-full border border-transparent text-muted-foreground hover:text-primary hover:bg-primary/10"
            >
              <a
                href={magnetUri}
                aria-label={`Open magnet link for ${result.Title}`}
                title="Open in local torrent app"
              >
                <Magnet className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </Button>
          </>
        ) : proxiedDownloadUrl && downloadUrl ? (
          <Button
            asChild
            variant="secondary"
            size="icon"
            className="h-8 w-8 rounded-full transition-all duration-200 shadow-sm border bg-background border-border hover:scale-110 hover:bg-primary hover:text-primary-foreground"
          >
            <a
              href={proxiedDownloadUrl}
              download
              aria-label={`Download torrent for ${result.Title}`}
              title="Download .torrent"
            >
              <DownloadLinkIcon link={downloadUrl} />
            </a>
          </Button>
        ) : (
          <Button
            type="button"
            variant="secondary"
            size="icon"
            disabled
            aria-label={`Download unavailable for ${result.Title}`}
            className="h-8 w-8 rounded-full shadow-sm border bg-background border-border"
          >
            <DownloadLinkIcon link={result.Link} />
          </Button>
        )}

        {onToggleSave && (
          <ToggleButton
            variant="ghost"
            size="icon"
            pressed={isSaved}
            label={`Save ${result.Title}`}
            title={isSaved ? "Remove from saved" : "Save torrent"}
            onClick={() => onToggleSave(result)}
            className={`h-8 w-8 rounded-full transition-all border ${
              isSaved
                ? "bg-badge-primary-soft border-badge-primary-soft-border text-badge-primary-soft-foreground"
                : "border-transparent text-muted-foreground hover:text-primary hover:bg-primary/10"
            }`}
          >
            <Bookmark
              className={`h-3.5 w-3.5 ${isSaved ? "fill-current" : ""}`}
              aria-hidden="true"
            />
          </ToggleButton>
        )}
      </div>
    </td>
  );
});
