import { memo } from "react";

import { Check, ExternalLink } from "lucide-react";

import { Button } from "@/components/ui/button";
import { convertSizeToGB } from "@/lib/searchUtils";
import { getSafeUrl } from "@/lib/utils";
import type { JackettSearchResult } from "@/types/search";

import { DownloadLinkIcon } from "./DownloadLinkIcon";

interface ResultsMobileCardProps {
  result: JackettSearchResult;
  copiedType: "magnet" | "source" | null;
  onCopy: (type: "magnet" | "source", content: string, id: string) => void;
}

export const ResultsMobileCard = memo(function ResultsMobileCard({
  result,
  copiedType,
  onCopy,
}: ResultsMobileCardProps) {
  const rowId =
    result.InfoHash || result.Link || `${result.Title}-${result.IndexerId}`;
  const isMagnetLink = Boolean(result.Link?.startsWith("magnet:"));
  const isMagnetCopied = copiedType === "magnet";
  const safeDownloadUrl = isMagnetLink ? "#" : getSafeUrl(result.Link);
  const safeDetailsUrl = getSafeUrl(result.Details);

  return (
    <div className="p-3 border-b border-border/50 hover:bg-muted/40 flex flex-col gap-2.5 transition-colors active:bg-muted/30">
      {/* Title */}
      <div
        className="font-semibold text-foreground/90 text-sm leading-snug line-clamp-2 break-words"
        title={result.Title}
      >
        {result.Title}
      </div>

      {/* Metadata Pill Row */}
      <div className="flex justify-between text-xs text-muted-foreground gap-2 flex-wrap items-center">
        <div className="flex gap-2 items-center flex-wrap">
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
        </div>
        <div className="truncate text-xs font-medium text-muted-foreground/90 ml-auto">
          {result.IndexerId}
        </div>
      </div>

      {/* Actions (44px Minimum Touch Targets) */}
      <div className="flex gap-2 pt-1">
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

        {isMagnetLink ? (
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
            onClick={() => onCopy("magnet", result.Link, rowId)}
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
                <DownloadLinkIcon link={result.Link} />
                <span className="ml-1.5">Magnet</span>
              </>
            )}
          </Button>
        ) : safeDownloadUrl !== "#" ? (
          <Button
            asChild
            variant="secondary"
            size="sm"
            className="min-h-[44px] h-11 px-3 text-xs font-semibold shadow-sm hover:scale-[1.01] transition-transform flex-1 hover:bg-primary hover:text-primary-foreground border border-border/60"
          >
            <a
              href={safeDownloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Download torrent for ${result.Title}`}
            >
              <DownloadLinkIcon link={result.Link} />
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

      {isMagnetLink && (
        <span className="sr-only" aria-live="polite">
          {isMagnetCopied ? "Magnet link copied to clipboard" : ""}
        </span>
      )}
    </div>
  );
});
