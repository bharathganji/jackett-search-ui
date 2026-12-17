import { memo } from "react";

import { Bookmark, Check, ExternalLink } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  convertSizeToGB,
  formatRelativeAge,
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getRowId,
} from "@/lib/searchUtils";
import { getSafeUrl } from "@/lib/utils";
import type { JackettSearchResult } from "@/types/search";

import { DownloadLinkIcon } from "./DownloadLinkIcon";
import { HighlightedTitle } from "./HighlightedTitle";

export interface CopiedAction {
  id: string;
  type: "magnet" | "source";
}

interface ResultsTableRowProps {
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
}

export const ResultsTableRow = memo(function ResultsTableRow({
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
}: Readonly<ResultsTableRowProps>) {
  const rowId = rowIdProp ?? getRowId(result);
  const magnetUri = getPrimaryMagnetUri(result);
  const downloadUrl = getPrimaryDownloadLink(result);
  const isMagnetCopied = copiedType === "magnet";
  const safeDetailsUrl = getSafeUrl(result.Details);
  const relativeAge = formatRelativeAge(result.PublishDate);
  const isFreeleech = result.DownloadVolumeFactor === 0;

  return (
    <>
      {/* Selection Checkbox */}
      <td className="w-[44px] py-3 pl-4 pr-1 align-middle text-center">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => {}}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect?.(rowId, rowIndex, e.shiftKey);
          }}
          aria-label={`Select ${result.Title}`}
          className="h-4 w-4 rounded border-2 border-muted-foreground/80 accent-primary cursor-pointer align-middle"
        />
      </td>

      {/* Title & Compact Metadata */}
      <td className="w-[39%] py-3 pl-2 pr-2 align-middle">
        <div className="space-y-1">
          <button
            type="button"
            onClick={(e) => onInspectDetails?.(result, e.currentTarget)}
            className="text-left font-semibold text-foreground/90 hover:text-primary leading-snug line-clamp-2 break-words transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            title={result.Title}
          >
            <HighlightedTitle
              title={result.Title}
              searchQuery={searchQuery}
              filterQuery={filterQuery}
            />
          </button>

          {(relativeAge ||
            result.CategoryDesc ||
            result.Year ||
            isFreeleech) && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
              {relativeAge && (
                <span
                  className="font-mono tabular-nums"
                  title={result.PublishDate ?? undefined}
                >
                  {relativeAge}
                </span>
              )}
              {result.CategoryDesc && (
                <span className="px-1.5 py-0 rounded bg-secondary/70 text-foreground/80 font-medium">
                  {result.CategoryDesc}
                </span>
              )}
              {result.Year && (
                <span className="font-mono tabular-nums text-muted-foreground/90">
                  {result.Year}
                </span>
              )}
              {isFreeleech && (
                <span className="px-1.5 py-0 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-500/30">
                  Freeleech
                </span>
              )}
            </div>
          )}
        </div>
      </td>

      {/* Seeders */}
      <td className="w-[7.5%] py-3 px-1 align-middle text-center">
        <span className="inline-block w-full font-bold text-primary bg-primary/10 rounded-full py-1 font-mono tabular-nums">
          {result.Seeders}
        </span>
      </td>

      {/* Leechers */}
      <td className="w-[7.5%] py-3 px-1 align-middle text-center text-muted-foreground font-medium font-mono tabular-nums">
        {result.Leechers ?? "--"}
      </td>

      {/* Size */}
      <td className="w-[12%] py-3 px-2 align-middle text-center">
        <span className="inline-block w-full text-muted-foreground font-medium bg-secondary/30 rounded-full py-1 font-mono tabular-nums">
          {convertSizeToGB(result.Size)}
        </span>
      </td>

      {/* Download / Magnet & Bookmark Actions */}
      <td className="w-[13%] py-3 px-1 align-middle text-center">
        <div className="flex items-center justify-center gap-1.5">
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
                className={`h-9 w-9 rounded-full transition-all duration-200 shadow-sm border ${
                  isMagnetCopied
                    ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-600 dark:text-emerald-400 scale-105"
                    : "bg-background border-border hover:scale-110 hover:bg-primary hover:text-primary-foreground"
                }`}
                onClick={() => onCopy("magnet", magnetUri, rowId)}
              >
                {isMagnetCopied ? (
                  <Check
                    className="h-4 w-4 animate-in zoom-in-50 duration-200"
                    aria-hidden="true"
                  />
                ) : (
                  <DownloadLinkIcon link={magnetUri} />
                )}
              </Button>
              <span className="sr-only" aria-live="polite">
                {isMagnetCopied ? "Magnet link copied to clipboard" : ""}
              </span>
            </>
          ) : downloadUrl ? (
            <Button
              asChild
              variant="secondary"
              size="icon"
              className="h-9 w-9 rounded-full transition-all duration-200 shadow-sm border bg-background border-border hover:scale-110 hover:bg-primary hover:text-primary-foreground"
            >
              <a
                href={downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Download torrent for ${result.Title}`}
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
              className="h-9 w-9 rounded-full shadow-sm border bg-background border-border"
            >
              <DownloadLinkIcon link={result.Link} />
            </Button>
          )}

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
              className={`h-9 w-9 rounded-full transition-all border ${
                isSaved
                  ? "bg-primary/15 border-primary/40 text-primary"
                  : "border-transparent text-muted-foreground hover:text-primary hover:bg-primary/10"
              }`}
            >
              <Bookmark
                className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`}
                aria-hidden="true"
              />
            </Button>
          )}
        </div>
      </td>

      {/* Details Link Action */}
      <td className="w-[7%] py-3 px-1 align-middle text-center">
        <div className="flex justify-center">
          {safeDetailsUrl !== "#" ? (
            <Button
              asChild
              variant="default"
              size="icon"
              className="h-9 w-9 rounded-full transition-all duration-200 shadow-md bg-primary/90 hover:bg-primary text-primary-foreground hover:scale-110"
            >
              <a
                href={safeDetailsUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open source details for ${result.Title}`}
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </Button>
          ) : (
            <Button
              type="button"
              variant="default"
              size="icon"
              disabled
              aria-label={`Source details unavailable for ${result.Title}`}
              className="h-9 w-9 rounded-full shadow-md bg-primary/90 text-primary-foreground"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </td>

      {/* Indexer */}
      <td className="w-[10%] py-3 pl-2 pr-4 align-middle text-right">
        <span
          className="block truncate text-xs text-muted-foreground/80 font-medium group-hover:text-primary transition-colors w-full"
          title={result.IndexerId}
        >
          {result.IndexerId}
        </span>
      </td>
    </>
  );
});
