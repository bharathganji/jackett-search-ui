import { memo } from "react";

import { ExternalLink, EyeOff } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SelectionCheckbox } from "@/components/ui/selection-checkbox";
import { type DownloadTorrentItem, buildProxiedTorrentUrl } from "@/lib/api";
import {
  type LiveStatusBadge,
  getLiveDownloadStatus,
} from "@/lib/downloadStatus";
import { getResultMirrors } from "@/lib/mirrorGrouping";
import type {
  PreparedQualityProfileTerms,
  QualityProfile,
} from "@/lib/qualityProfiles";
import { getParsedRelease } from "@/lib/releaseParser";
import {
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getRowId,
} from "@/lib/resultNormalizer";
import { convertSizeToGB, formatRelativeAge } from "@/lib/searchDisplay";
import { getSafeUrl } from "@/lib/utils";
import type { JackettSearchResult, RowDensity } from "@/types/search";

import { BestMatchScorePill } from "./BestMatchScorePill";
import { HighlightedTitle } from "./HighlightedTitle";
import { ResultMetadataBadges } from "./ResultMetadataBadges";
import { ResultsTableRowActions } from "./ResultsTableRowActions";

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
  onSendToClient?: ((result: JackettSearchResult) => void) | undefined;
  activeClientName?: string | undefined;
  isSendingToClient?: boolean | undefined;
  isSentToClient?: boolean | undefined;
  liveStatus?: LiveStatusBadge | null | undefined;
  liveStatusByHash?: ReadonlyMap<string, DownloadTorrentItem> | undefined;
  rowDensity?: RowDensity | undefined;
  onBadgeClick?: ((badge: string, altKey: boolean) => void) | undefined;
  onReleaseGroupClick?: ((group: string, altKey: boolean) => void) | undefined;
  onBlockReleaseGroup?: ((group: string) => void) | undefined;
  onIndexerClick?: ((indexerId: string, altKey: boolean) => void) | undefined;
  onHideResult?: ((result: JackettSearchResult) => void) | undefined;
  isNew?: boolean | undefined;
  bestMatchProfile?: QualityProfile | null | undefined;
  preparedProfileTerms?: PreparedQualityProfileTerms | undefined;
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
  onSendToClient,
  activeClientName,
  isSendingToClient = false,
  isSentToClient = false,
  liveStatus: liveStatusProp,
  liveStatusByHash,
  rowDensity = "comfortable",
  onBadgeClick,
  onReleaseGroupClick,
  onBlockReleaseGroup,
  onIndexerClick,
  onHideResult,
  isNew = false,
  bestMatchProfile = null,
  preparedProfileTerms,
}: Readonly<ResultsTableRowProps>) {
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
  const liveStatus =
    liveStatusProp !== undefined
      ? liveStatusProp
      : getLiveDownloadStatus(result, liveStatusByHash);
  const cellPy = rowDensity === "compact" ? "py-1.5" : "py-3";

  return (
    <>
      {/* Selection Checkbox */}
      <td className={`w-[44px] ${cellPy} pl-4 pr-1 align-middle text-center`}>
        <SelectionCheckbox
          checked={isSelected}
          onChange={() => {}}
          onClick={(e) => {
            e.stopPropagation();
            onToggleSelect?.(rowId, rowIndex, e.shiftKey);
          }}
          ariaLabel={`Select ${result.Title}`}
          inputClassName="border-2 border-muted-foreground/80 align-middle"
        />
      </td>

      {/* Title & Compact Metadata */}
      <td className={`w-[39%] ${cellPy} pl-2 pr-2 align-middle`}>
        <div className={rowDensity === "compact" ? "space-y-0.5" : "space-y-1"}>
          <button
            type="button"
            onClick={(e) => onInspectDetails?.(result, e.currentTarget)}
            className="inline-flex items-center min-h-6 min-w-6 max-w-full text-left font-semibold text-foreground/90 hover:text-primary leading-snug transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            title={result.Title}
          >
            <span className="line-clamp-2 break-words">
              <HighlightedTitle
                title={result.Title}
                searchQuery={searchQuery}
                filterQuery={filterQuery}
              />
            </span>
          </button>

          {(isNew ||
            bestMatchProfile ||
            relativeAge ||
            result.CategoryDesc ||
            result.Year ||
            isFreeleech ||
            parsed.badges.length > 0 ||
            parsed.releaseGroup ||
            liveStatus) && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
              {bestMatchProfile && (
                <BestMatchScorePill
                  result={result}
                  profile={bestMatchProfile}
                  preparedTerms={preparedProfileTerms}
                />
              )}
              {isNew && (
                <span className="inline-flex items-center rounded-md border border-badge-success-soft-border bg-badge-success-soft px-1.5 py-0 text-[10px] font-bold uppercase tracking-wide text-badge-success-soft-foreground">
                  NEW
                </span>
              )}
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
              <ResultMetadataBadges
                badges={parsed.badges}
                editions={parsed.editions}
                audioFlags={parsed.audioFlags}
                languages={parsed.languages}
                releaseGroup={parsed.releaseGroup}
                isFreeleech={isFreeleech}
                liveStatus={liveStatus}
                onBadgeClick={onBadgeClick}
                onReleaseGroupClick={onReleaseGroupClick}
                onBlockReleaseGroup={onBlockReleaseGroup}
              />
            </div>
          )}
        </div>
      </td>

      {/* Seeders */}
      <td className={`w-[7.5%] ${cellPy} px-1 align-middle text-center`}>
        <Badge
          as="span"
          variant="info"
          className="inline-block w-full justify-center rounded-full py-1 font-mono tabular-nums border-0"
        >
          {result.Seeders}
        </Badge>
      </td>

      {/* Leechers */}
      <td
        className={`w-[7.5%] ${cellPy} px-1 align-middle text-center text-muted-foreground font-medium font-mono tabular-nums`}
      >
        {result.Leechers ?? "--"}
      </td>

      {/* Size */}
      <td className={`w-[12%] ${cellPy} px-2 align-middle text-center`}>
        <span className="inline-block w-full text-muted-foreground font-medium bg-secondary/30 rounded-full py-1 font-mono tabular-nums">
          {convertSizeToGB(result.Size)}
        </span>
      </td>

      {/* Download / Magnet, Send to Client & Bookmark Actions */}
      <ResultsTableRowActions
        result={result}
        rowId={rowId}
        cellPy={cellPy}
        magnetUri={magnetUri}
        downloadUrl={downloadUrl}
        proxiedDownloadUrl={proxiedDownloadUrl}
        isMagnetCopied={isMagnetCopied}
        onCopy={onCopy}
        canSend={canSend}
        onSendToClient={onSendToClient}
        activeClientName={activeClientName}
        isSendingToClient={isSendingToClient}
        isSentToClient={isSentToClient}
        isSaved={isSaved}
        onToggleSave={onToggleSave}
      />

      {/* Details Link Action */}
      <td className={`w-[7%] ${cellPy} px-1 align-middle text-center`}>
        <div className="flex justify-center">
          {safeDetailsUrl !== "#" ? (
            <Button
              asChild
              variant="default"
              size="icon"
              className="h-8 w-8 rounded-full transition-all duration-200 shadow-md bg-primary/90 hover:bg-primary text-primary-foreground hover:scale-110"
            >
              <a
                href={safeDetailsUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Open source details for ${result.Title}`}
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </Button>
          ) : (
            <Button
              type="button"
              variant="default"
              size="icon"
              disabled
              aria-label={`Source details unavailable for ${result.Title}`}
              className="h-8 w-8 rounded-full shadow-md bg-primary/90 text-primary-foreground"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          )}
          {onHideResult && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Hide ${result.Title}`}
              title="Hide this release"
              onClick={() => onHideResult(result)}
              className="h-7 w-7 rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          )}
        </div>
      </td>

      {/* Indexer & Multi-Tracker Mirror Badge */}
      <td className={`w-[10%] ${cellPy} pl-2 pr-4 align-middle text-right`}>
        <div className="flex flex-col items-end gap-1.5">
          {onIndexerClick ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onIndexerClick(result.IndexerId, e.altKey);
              }}
              className="target-min-hit inline-flex items-center justify-end min-h-6 min-w-6 max-w-full text-right text-xs text-muted-foreground/80 font-medium hover:text-primary hover:underline transition-colors cursor-pointer"
              title={`Filter by ${result.IndexerId} · Alt+click to exclude`}
            >
              <span className="truncate">{result.IndexerId}</span>
            </button>
          ) : (
            <span
              className="block truncate text-xs text-muted-foreground/80 font-medium group-hover:text-primary transition-colors w-full"
              title={result.IndexerId}
            >
              {result.IndexerId}
            </span>
          )}
          {extraMirrorCount > 0 && (
            <button
              type="button"
              onClick={(e) => onInspectDetails?.(result, e.currentTarget)}
              className="target-min-hit inline-flex items-center justify-center min-h-6 rounded-full bg-badge-info hover:bg-badge-info/80 text-badge-info-foreground border border-badge-info-border px-2 py-0.5 text-[10px] font-semibold transition-colors whitespace-nowrap"
              title={`Available on ${mirrors.length} trackers — click to compare`}
            >
              +{extraMirrorCount}{" "}
              {extraMirrorCount === 1 ? "tracker" : "trackers"}
            </button>
          )}
        </div>
      </td>
    </>
  );
});
