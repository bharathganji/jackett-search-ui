import {
  Check,
  ExternalLink,
  EyeOff,
  HardDriveDownload,
  Loader2,
  Magnet,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { JackettSearchResult } from "@/types/search";

import { DownloadLinkIcon } from "./DownloadLinkIcon";

interface ResultsMobileCardActionsProps {
  result: JackettSearchResult;
  rowId: string;
  canSend: boolean;
  isSendingToClient: boolean;
  isSentToClient: boolean;
  activeClientName?: string | undefined;
  safeDetailsUrl: string;
  magnetUri: string | null;
  proxiedDownloadUrl: string | null;
  downloadUrl: string | null;
  isMagnetCopied: boolean;
  onSendToClient?: ((result: JackettSearchResult) => void) | undefined;
  onCopy: (type: "magnet" | "source", content: string, id: string) => void;
  onHideResult?: ((result: JackettSearchResult) => void) | undefined;
}

export function ResultsMobileCardActions({
  result,
  rowId,
  canSend,
  isSendingToClient,
  isSentToClient,
  activeClientName,
  safeDetailsUrl,
  magnetUri,
  proxiedDownloadUrl,
  downloadUrl,
  isMagnetCopied,
  onSendToClient,
  onCopy,
  onHideResult,
}: ResultsMobileCardActionsProps) {
  return (
    <div className="flex flex-wrap gap-2 pt-1">
      {canSend && onSendToClient && (
        <Button
          type="button"
          variant={isSentToClient ? "success" : "default"}
          size="sm"
          disabled={isSendingToClient}
          aria-label={
            isSentToClient
              ? `Queued ${result.Title} in ${activeClientName ?? "download client"}`
              : `Send ${result.Title} to ${activeClientName ?? "download client"}`
          }
          className="min-h-[44px] h-11 px-3 text-xs font-semibold shadow-sm flex-1 min-w-[110px]"
          onClick={() => onSendToClient(result)}
        >
          {isSendingToClient ? (
            <Loader2
              className="h-4 w-4 mr-1.5 animate-spin"
              aria-hidden="true"
            />
          ) : isSentToClient ? (
            <Check className="h-4 w-4 mr-1.5" aria-hidden="true" />
          ) : (
            <HardDriveDownload className="h-4 w-4 mr-1.5" aria-hidden="true" />
          )}
          <span>{isSentToClient ? "Queued" : "Send"}</span>
        </Button>
      )}

      {safeDetailsUrl !== "#" ? (
        <Button
          asChild
          variant="outline"
          size="sm"
          className="min-h-[44px] h-11 px-3 text-xs font-semibold shadow-sm hover:scale-[1.01] transition-transform flex-1 border-control-border"
        >
          <a
            href={safeDetailsUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Source details for ${result.Title}`}
          >
            <ExternalLink className="h-4 w-4 mr-1.5" aria-hidden="true" />
            <span>Source</span>
          </a>
        </Button>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled
          aria-label={`Source details unavailable for ${result.Title}`}
          className="min-h-[44px] h-11 px-3 text-xs font-semibold shadow-sm flex-1 border-control-border"
        >
          <ExternalLink className="h-4 w-4 mr-1.5" aria-hidden="true" />
          <span>Source</span>
        </Button>
      )}

      {magnetUri ? (
        <>
          <Button
            type="button"
            variant={isMagnetCopied ? "success" : "secondary"}
            size="sm"
            aria-label={
              isMagnetCopied
                ? "Magnet copied to clipboard"
                : `Copy magnet link for ${result.Title}`
            }
            className={`min-h-[44px] h-11 px-3 text-xs font-semibold shadow-sm hover:scale-[1.01] transition-transform flex-1 ${
              isMagnetCopied
                ? ""
                : "hover:bg-primary hover:text-primary-foreground border border-control-border"
            }`}
            onClick={() => onCopy("magnet", magnetUri, rowId)}
          >
            {isMagnetCopied ? (
              <>
                <Check
                  className="h-4 w-4 mr-1.5 animate-in zoom-in-50"
                  aria-hidden="true"
                />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <DownloadLinkIcon link={magnetUri} />
                <span className="ml-1.5">Magnet</span>
              </>
            )}
          </Button>
          <Button
            asChild
            variant="outline"
            size="icon"
            className="min-h-[44px] min-w-[44px] h-11 w-11 shrink-0 border-control-border"
          >
            <a
              href={magnetUri}
              aria-label={`Open magnet link for ${result.Title}`}
              title="Open in local torrent app"
            >
              <Magnet className="h-4 w-4" aria-hidden="true" />
            </a>
          </Button>
        </>
      ) : proxiedDownloadUrl && downloadUrl ? (
        <Button
          asChild
          variant="secondary"
          size="sm"
          className="min-h-[44px] h-11 px-3 text-xs font-semibold shadow-sm hover:scale-[1.01] transition-transform flex-1 hover:bg-primary hover:text-primary-foreground border border-control-border"
        >
          <a
            href={proxiedDownloadUrl}
            download
            aria-label={`Download torrent for ${result.Title}`}
          >
            <DownloadLinkIcon link={downloadUrl} />
            <span className="ml-1.5">Download</span>
          </a>
        </Button>
      ) : (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled
          aria-label={`Download unavailable for ${result.Title}`}
          className="min-h-[44px] h-11 px-3 text-xs font-semibold shadow-sm flex-1 border border-control-border"
        >
          <DownloadLinkIcon link={result.Link} />
          <span className="ml-1.5">Download</span>
        </Button>
      )}
      {onHideResult && (
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={`Hide ${result.Title}`}
          title="Hide this release"
          onClick={() => onHideResult(result)}
          className="min-h-[44px] min-w-[44px] h-11 w-11 shrink-0 border-control-border text-muted-foreground hover:text-destructive hover:bg-destructive/10"
        >
          <EyeOff className="h-4 w-4" aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
