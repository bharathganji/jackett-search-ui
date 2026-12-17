import { memo } from "react";

import {
  Bookmark,
  Check,
  ExternalLink,
  HardDriveDownload,
  Loader2,
  Magnet,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { buildProxiedTorrentUrl } from "@/lib/api";
import {
  convertSizeToGB,
  formatRelativeAge,
  getParsedRelease,
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getResultMirrors,
  getRowId,
} from "@/lib/searchUtils";
import { getSafeUrl } from "@/lib/utils";
import type { JackettSearchResult } from "@/types/search";

import { DownloadLinkIcon } from "./DownloadLinkIcon";
import { HighlightedTitle } from "./HighlightedTitle";

interface ResultsMobileCardProps {
  result: JackettSearchResult;
  rowIndex: number;
  rowId?: string | undefined;
  copiedType: "magnet" | "source" | null;
  onCopy: (type: "magnet" | "source", content: string, id: string) => void;
  searchQuery?: string | undefined;
  filterQuery?: string | undefined;
  isSelected?: boolean | undefined;
  onToggleSelect?:
    ((key: string, index: number, shiftKey: boolean) => void) | undefined;
  isSaved?: boolean | undefined;
  onToggleSave?: ((result: JackettSearchResult) => void) | undefined;
  onInspectDetails?:
    | ((result: JackettSearchResult, triggerEl: HTMLElement | null) => void)
    | undefined;
  onSendToClient?: ((result: JackettSearchResult) => void) | undefined;
  activeClientName?: string | undefined;
  isSendingToClient?: boolean | undefined;
  isSentToClient?: boolean | undefined;
}

export const ResultsMobileCard = memo(function ResultsMobileCard({
  result,
  rowIndex,
  rowId: rowIdProp,
  copiedType,
  onCopy,
  searchQuery,
  filterQuery,
  isSelected = false,
  onToggleSelect,
  isSaved = false,
  onToggleSave,
  onInspectDetails,
  onSendToClient,
  activeClientName,
  isSendingToClient = false,
  isSentToClient = false,
}: ResultsMobileCardProps) {
  const rowId = rowIdProp ?? getRowId(result);
  const magnetUri = getPrimaryMagnetUri(result);
  const downloadUrl = getPrimaryDownloadLink(result);
  const proxiedDownloadUrl = downloadUrl
    ? buildProxiedTorrentUrl(downloadUrl, result.Title)
    : null;
  const isMagnetCopied = copiedType === "magnet";
  const safeDetailsUrl = getSafeUrl(result.Details);
  const relativeAge = formatRelativeAge(result.PublishDate);
  const isFreeleech = result.DownloadVolumeFactor === 0;
  const parsed = getParsedRelease(result);
  const mirrors = getResultMirrors(result);
  const extraMirrorCount = mirrors.length - 1;
  const canSend = Boolean(onSendToClient && (magnetUri || downloadUrl));

  return (
    <div
      className={`p-3 border-b border-border/50 hover:bg-muted/40 flex flex-col gap-2.5 transition-colors active:bg-muted/30 ${
        isSelected ? "bg-primary/5" : ""
      }`}
    >
      {/* Top Row: Checkbox + Title + Bookmark */}
      <div className="flex items-start gap-2.5">
        {onToggleSelect && (
          <label className="flex items-center justify-center min-h-[44px] min-w-[32px] -my-2 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => {}}
              onClick={(e) => {
                e.stopPropagation();
                onToggleSelect(rowId, rowIndex, e.shiftKey);
              }}
              aria-label={`Select ${result.Title}`}
              className="h-4 w-4 rounded border-2 border-muted-foreground/80 accent-primary cursor-pointer"
            />
          </label>
        )}

        <button
          type="button"
          onClick={(e) => onInspectDetails?.(result, e.currentTarget)}
          className="text-left font-semibold text-foreground/90 text-sm leading-snug line-clamp-2 break-words flex-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          title={result.Title}
        >
          <HighlightedTitle
            title={result.Title}
            searchQuery={searchQuery}
            filterQuery={filterQuery}
          />
        </button>

        {onToggleSave && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-pressed={isSaved}
            aria-label={
              isSaved
                ? `Remove ${result.Title} from saved`
                : `Save ${result.Title}`
            }
            onClick={() => onToggleSave(result)}
            className={`min-h-[44px] min-w-[44px] h-11 w-11 -my-2 -mr-1 rounded-full shrink-0 ${
              isSaved ? "text-primary" : "text-muted-foreground"
            }`}
          >
            <Bookmark
              className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`}
              aria-hidden="true"
            />
          </Button>
        )}
      </div>

      {/* Metadata Pill Row */}
      <div className="flex justify-between text-xs text-muted-foreground gap-2 flex-wrap items-center">
        <div className="flex gap-1.5 items-center flex-wrap">
          <span className="flex-shrink-0 bg-primary/15 px-2 py-0.5 rounded-full text-primary font-bold font-mono tabular-nums">
            {result.Seeders} seeds
          </span>
          <span className="flex-shrink-0 bg-secondary/50 px-2 py-0.5 rounded-full text-foreground/80 font-mono tabular-nums">
            {convertSizeToGB(result.Size)}
          </span>
          {result.Leechers !== null && (
            <span className="flex-shrink-0 bg-secondary/30 px-2 py-0.5 rounded-full text-muted-foreground font-mono tabular-nums">
              {result.Leechers} leeches
            </span>
          )}
          {relativeAge && (
            <span className="flex-shrink-0 bg-secondary/30 px-2 py-0.5 rounded-full text-muted-foreground font-mono tabular-nums">
              {relativeAge}
            </span>
          )}
          {result.CategoryDesc && (
            <span className="flex-shrink-0 bg-secondary/60 px-2 py-0.5 rounded-full text-foreground/80 font-medium">
              {result.CategoryDesc}
            </span>
          )}
          {parsed.badges.map((badge) => (
            <span
              key={badge}
              className="flex-shrink-0 bg-primary/10 px-2 py-0.5 rounded-full text-primary/90 font-mono text-[10px] font-semibold"
            >
              {badge}
            </span>
          ))}
          {isFreeleech && (
            <span className="flex-shrink-0 bg-emerald-500/15 px-2 py-0.5 rounded-full text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-500/30">
              Freeleech
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 ml-auto">
          <span className="truncate text-xs font-medium text-muted-foreground/90">
            {result.IndexerId}
          </span>
          {extraMirrorCount > 0 && (
            <button
              type="button"
              onClick={(e) => onInspectDetails?.(result, e.currentTarget)}
              className="inline-flex items-center rounded-full bg-primary/10 text-primary border border-primary/25 px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap"
            >
              +{extraMirrorCount}{" "}
              {extraMirrorCount === 1 ? "tracker" : "trackers"}
            </button>
          )}
        </div>
      </div>

      {/* Actions (44px Minimum Touch Targets) */}
      <div className="flex flex-wrap gap-2 pt-1">
        {canSend && onSendToClient && (
          <Button
            type="button"
            variant={isSentToClient ? "secondary" : "default"}
            size="sm"
            disabled={isSendingToClient}
            aria-label={
              isSentToClient
                ? `Sent ${result.Title} to ${activeClientName ?? "download client"}`
                : `Send ${result.Title} to ${activeClientName ?? "download client"}`
            }
            className={`min-h-[44px] h-11 px-3 text-xs font-semibold shadow-sm flex-1 min-w-[110px] ${
              isSentToClient
                ? "bg-emerald-600 hover:bg-emerald-600 text-white"
                : ""
            }`}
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
              <HardDriveDownload
                className="h-4 w-4 mr-1.5"
                aria-hidden="true"
              />
            )}
            <span>{isSentToClient ? "Queued" : "Send"}</span>
          </Button>
        )}

        {safeDetailsUrl !== "#" ? (
          <Button
            asChild
            variant="outline"
            size="sm"
            className="min-h-[44px] h-11 px-3 text-xs font-semibold shadow-sm hover:scale-[1.01] transition-transform flex-1 border-border/70"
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
            className="min-h-[44px] h-11 px-3 text-xs font-semibold shadow-sm flex-1 border-border/70"
          >
            <ExternalLink className="h-4 w-4 mr-1.5" aria-hidden="true" />
            <span>Source</span>
          </Button>
        )}

        {magnetUri ? (
          <>
            <Button
              type="button"
              variant={isMagnetCopied ? "default" : "secondary"}
              size="sm"
              aria-label={
                isMagnetCopied
                  ? "Magnet copied to clipboard"
                  : `Copy magnet link for ${result.Title}`
              }
              className={`min-h-[44px] h-11 px-3 text-xs font-semibold shadow-sm hover:scale-[1.01] transition-transform flex-1 ${
                isMagnetCopied
                  ? "bg-emerald-600 hover:bg-emerald-600 text-white"
                  : "hover:bg-primary hover:text-primary-foreground border border-border/60"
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
              className="min-h-[44px] min-w-[44px] h-11 w-11 shrink-0 border-border/70"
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
            className="min-h-[44px] h-11 px-3 text-xs font-semibold shadow-sm hover:scale-[1.01] transition-transform flex-1 hover:bg-primary hover:text-primary-foreground border border-border/60"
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
            className="min-h-[44px] h-11 px-3 text-xs font-semibold shadow-sm flex-1 border border-border/60"
          >
            <DownloadLinkIcon link={result.Link} />
            <span className="ml-1.5">Download</span>
          </Button>
        )}
      </div>

      {magnetUri && (
        <span className="sr-only" aria-live="polite">
          {isMagnetCopied ? "Magnet link copied to clipboard" : ""}
        </span>
      )}
    </div>
  );
});
