import { memo } from "react";

import { Check, ExternalLink } from "lucide-react";

import { Button } from "@/components/ui/button";
import { convertSizeToGB } from "@/lib/searchUtils";
import { getSafeUrl } from "@/lib/utils";
import type { JackettSearchResult } from "@/types/search";

import { DownloadLinkIcon } from "./DownloadLinkIcon";

export interface CopiedAction {
  id: string;
  type: "magnet" | "source";
}

interface ResultsTableRowProps {
  result: JackettSearchResult;
  copiedType: "magnet" | "source" | null;
  onCopy: (type: "magnet" | "source", content: string, id: string) => void;
}

export const ResultsTableRow = memo(function ResultsTableRow({
  result,
  copiedType,
  onCopy,
}: Readonly<ResultsTableRowProps>) {
  const rowId =
    result.InfoHash || result.Link || `${result.Title}-${result.IndexerId}`;
  const isMagnetLink = Boolean(result.Link?.startsWith("magnet:"));
  const isMagnetCopied = copiedType === "magnet";
  const safeDownloadUrl = isMagnetLink ? "#" : getSafeUrl(result.Link);
  const safeDetailsUrl = getSafeUrl(result.Details);

  return (
    <>
      {/* Title */}
      <td className="w-[41.67%] py-3 pl-4 pr-2 align-middle">
        <div
          className="font-semibold text-foreground/90 leading-snug line-clamp-2 break-words"
          title={result.Title}
        >
          {result.Title}
        </div>
      </td>

      {/* Seeders */}
      <td className="w-[8.33%] py-3 px-1 align-middle text-center">
        <span className="inline-block w-full font-bold text-primary bg-primary/10 rounded-full py-1 font-mono tabular-nums">
          {result.Seeders}
        </span>
      </td>

      {/* Leechers */}
      <td className="w-[8.33%] py-3 px-1 align-middle text-center text-muted-foreground font-medium font-mono tabular-nums">
        {result.Leechers ?? "--"}
      </td>

      {/* Size */}
      <td className="w-[16.67%] py-3 px-2 align-middle text-center">
        <span className="inline-block w-full text-muted-foreground font-medium bg-secondary/30 rounded-full py-1 font-mono tabular-nums">
          {convertSizeToGB(result.Size)}
        </span>
      </td>

      {/* Download / Magnet Action */}
      <td className="w-[8.33%] py-3 px-1 align-middle text-center">
        <div className="flex justify-center">
          {isMagnetLink ? (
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
                onClick={() => onCopy("magnet", result.Link, rowId)}
              >
                {isMagnetCopied ? (
                  <Check
                    className="h-4 w-4 animate-in zoom-in-50 duration-200"
                    aria-hidden="true"
                  />
                ) : (
                  <DownloadLinkIcon link={result.Link} />
                )}
              </Button>
              <span className="sr-only" aria-live="polite">
                {isMagnetCopied ? "Magnet link copied to clipboard" : ""}
              </span>
            </>
          ) : safeDownloadUrl !== "#" ? (
            <Button
              asChild
              variant="secondary"
              size="icon"
              className="h-9 w-9 rounded-full transition-all duration-200 shadow-sm border bg-background border-border hover:scale-110 hover:bg-primary hover:text-primary-foreground"
            >
              <a
                href={safeDownloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Download torrent for ${result.Title}`}
              >
                <DownloadLinkIcon link={result.Link} />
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
        </div>
      </td>

      {/* Details Link Action */}
      <td className="w-[8.33%] py-3 px-1 align-middle text-center">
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
      <td className="w-[8.33%] py-3 pl-2 pr-4 align-middle text-right">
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
