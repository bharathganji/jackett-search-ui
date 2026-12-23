import { memo } from "react";

import { Bookmark } from "lucide-react";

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
import type { JackettSearchResult } from "@/types/search";

import { BestMatchScorePill } from "./BestMatchScorePill";
import { HighlightedTitle } from "./HighlightedTitle";
import { ResultsMobileCardActions } from "./ResultsMobileCardActions";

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
  liveStatus?: LiveStatusBadge | null | undefined;
  liveStatusByHash?: ReadonlyMap<string, DownloadTorrentItem> | undefined;
  onBadgeClick?: ((badge: string, altKey: boolean) => void) | undefined;
  onReleaseGroupClick?: ((group: string, altKey: boolean) => void) | undefined;
  onIndexerClick?: ((indexerId: string, altKey: boolean) => void) | undefined;
  onHideResult?: ((result: JackettSearchResult) => void) | undefined;
  isNew?: boolean | undefined;
  bestMatchProfile?: QualityProfile | null | undefined;
  preparedProfileTerms?: PreparedQualityProfileTerms | undefined;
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
  liveStatus: liveStatusProp,
  liveStatusByHash,
  onBadgeClick,
  onReleaseGroupClick,
  onIndexerClick,
  onHideResult,
  isNew = false,
  bestMatchProfile = null,
  preparedProfileTerms,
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
  const liveStatus =
    liveStatusProp !== undefined
      ? liveStatusProp
      : getLiveDownloadStatus(result, liveStatusByHash);

  return (
    <div
      className={`p-3 border-b border-border/50 hover:bg-muted/40 flex flex-col gap-2.5 transition-colors active:bg-muted/30 ${
        isSelected ? "bg-primary/5" : ""
      }`}
    >
      {/* Top Row: Checkbox + Title + Bookmark */}
      <div className="flex items-start gap-2.5">
        {onToggleSelect && (
          <SelectionCheckbox
            size="mobile"
            checked={isSelected}
            onChange={() => {}}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect(rowId, rowIndex, e.shiftKey);
            }}
            ariaLabel={`Select ${result.Title}`}
            className="-my-2 shrink-0"
            inputClassName="border-2 border-muted-foreground/80"
          />
        )}

        <button
          type="button"
          onClick={(e) => onInspectDetails?.(result, e.currentTarget)}
          className="text-left font-semibold text-foreground/90 text-sm leading-snug line-clamp-2 break-words flex-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          title={result.Title}
        >
          {isNew && (
            <span className="inline-flex items-center mr-1.5 align-middle rounded-md border border-badge-success-soft-border bg-badge-success-soft px-1.5 py-0 text-[10px] font-bold uppercase tracking-wide text-badge-success-soft-foreground">
              NEW
            </span>
          )}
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
          {bestMatchProfile && (
            <BestMatchScorePill
              result={result}
              profile={bestMatchProfile}
              preparedTerms={preparedProfileTerms}
            />
          )}
          <Badge
            as="span"
            variant="info"
            className="flex-shrink-0 rounded-full px-2 py-0.5 text-xs font-bold font-mono tabular-nums border-0"
          >
            {result.Seeders} seeds
          </Badge>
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
          {parsed.badges.map((badge) =>
            onBadgeClick ? (
              <button
                key={badge}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onBadgeClick(badge, e.altKey);
                }}
                title={`Filter by ${badge} · Alt+click to exclude`}
                className="target-min-hit inline-flex items-center justify-center min-h-6 min-w-6 flex-shrink-0 rounded-full border border-badge-info-border bg-badge-info px-2 py-0.5 font-mono text-[10px] font-semibold text-badge-info-foreground hover:bg-primary hover:text-primary-foreground transition-colors"
              >
                {badge}
              </button>
            ) : (
              <Badge
                key={badge}
                as="span"
                variant="info"
                className="flex-shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px]"
              >
                {badge}
              </Badge>
            )
          )}
          {parsed.releaseGroup &&
            (onReleaseGroupClick ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onReleaseGroupClick(parsed.releaseGroup!, e.altKey);
                }}
                title={`Filter by group ${parsed.releaseGroup} · Alt+click to exclude`}
                className="target-min-hit inline-flex items-center justify-center min-h-6 min-w-6 flex-shrink-0 rounded-full border border-control-border bg-secondary/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-foreground/85 hover:bg-primary hover:text-primary-foreground transition-colors"
              >
                -{parsed.releaseGroup}
              </button>
            ) : (
              <span className="flex-shrink-0 rounded-full border border-border/70 bg-secondary/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-foreground/85">
                -{parsed.releaseGroup}
              </span>
            ))}
          {isFreeleech && (
            <Badge
              as="span"
              variant="successSoft"
              className="flex-shrink-0 rounded-full px-2 py-0.5 text-xs"
            >
              Freeleech
            </Badge>
          )}
          {liveStatus && (
            <Badge
              as="span"
              variant={
                liveStatus.tone === "success"
                  ? "successSoft"
                  : liveStatus.tone === "info"
                    ? "info"
                    : "secondary"
              }
              className="flex-shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px]"
              title={liveStatus.title}
            >
              {liveStatus.label}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1.5 ml-auto">
          {onIndexerClick ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onIndexerClick(result.IndexerId, e.altKey);
              }}
              className="target-min-hit inline-flex items-center min-h-6 min-w-6 max-w-full text-xs font-medium text-muted-foreground/90 hover:text-primary hover:underline"
              title={`Filter by ${result.IndexerId} · Alt+click to exclude`}
            >
              <span className="truncate">{result.IndexerId}</span>
            </button>
          ) : (
            <span className="truncate text-xs font-medium text-muted-foreground/90">
              {result.IndexerId}
            </span>
          )}
          {extraMirrorCount > 0 && (
            <button
              type="button"
              onClick={(e) => onInspectDetails?.(result, e.currentTarget)}
              className="target-min-hit inline-flex items-center justify-center min-h-6 rounded-full bg-badge-info text-badge-info-foreground border border-badge-info-border px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap"
            >
              +{extraMirrorCount}{" "}
              {extraMirrorCount === 1 ? "tracker" : "trackers"}
            </button>
          )}
        </div>
      </div>

      <ResultsMobileCardActions
        result={result}
        rowId={rowId}
        canSend={canSend}
        isSendingToClient={isSendingToClient}
        isSentToClient={isSentToClient}
        activeClientName={activeClientName}
        safeDetailsUrl={safeDetailsUrl}
        magnetUri={magnetUri}
        proxiedDownloadUrl={proxiedDownloadUrl}
        downloadUrl={downloadUrl}
        isMagnetCopied={isMagnetCopied}
        onSendToClient={onSendToClient}
        onCopy={onCopy}
        onHideResult={onHideResult}
      />
    </div>
  );
});
