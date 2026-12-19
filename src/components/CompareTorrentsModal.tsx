import { useId, useRef } from "react";

import { Scale, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ModalDialog } from "@/components/ui/modal-dialog";
import type { DownloadTorrentItem } from "@/lib/api";
import { computeCompareWinners, formatSeedTimeShort } from "@/lib/compareUtils";
import type { LiveStatusBadge } from "@/lib/downloadStatus";
import {
  convertSizeToGB,
  formatRelativeAge,
  getParsedRelease,
  getResultMirrors,
  getRowId,
} from "@/lib/searchUtils";
import type { JackettSearchResult } from "@/types/search";

import { CompareActionsRow } from "./compare/CompareActionsRow";

const MAX_COMPARE_ITEMS = 4;

interface CompareTorrentsModalProps {
  open: boolean;
  items: JackettSearchResult[];
  onClose: () => void;
  onCopy: (type: "magnet" | "source", content: string) => void;
  onSendToClient?: ((result: JackettSearchResult) => void) | undefined;
  activeClientName?: string | undefined;
  sendingKeys?: Set<string> | undefined;
  sentKeys?: Set<string> | undefined;
  liveStatusByHash?: ReadonlyMap<string, DownloadTorrentItem> | undefined;
  liveBadgeByHash?: ReadonlyMap<string, LiveStatusBadge> | undefined;
  restoreFocusTo?: HTMLElement | null;
}

function BestCue() {
  return (
    <span className="ml-1.5 inline-flex items-center rounded px-1 py-0.5 text-[10px] font-bold bg-badge-success-soft text-badge-success-soft-foreground border border-badge-success-soft-border">
      Best
    </span>
  );
}

function formatVolumeFactor(result: JackettSearchResult): string {
  const dl = result.DownloadVolumeFactor;
  const ul = result.UploadVolumeFactor;
  if (dl === 0) {
    return ul && ul > 1 ? `Freeleech · ${ul}x UL` : "Freeleech";
  }
  if (dl !== null && dl !== undefined) {
    const dlLabel = dl < 1 ? `${Math.round(dl * 100)}% DL` : `${dl}x DL`;
    return ul && ul > 1 ? `${dlLabel} · ${ul}x UL` : dlLabel;
  }
  return "--";
}

export function CompareTorrentsModal({
  open,
  items,
  onClose,
  onCopy,
  onSendToClient,
  activeClientName,
  sendingKeys,
  sentKeys,
  liveStatusByHash,
  liveBadgeByHash,
  restoreFocusTo,
}: CompareTorrentsModalProps) {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const isOpen = open && items.length >= 2;
  if (!isOpen) return null;

  const displayedItems = items.slice(0, MAX_COMPARE_ITEMS);
  const wasCapped = items.length > MAX_COMPARE_ITEMS;
  const winners = computeCompareWinners(displayedItems);

  return (
    <ModalDialog
      open={isOpen}
      onClose={onClose}
      labelledBy={titleId}
      initialFocusRef={closeBtnRef}
      restoreFocusTo={restoreFocusTo}
      containerClassName="p-3 sm:p-6"
      backdropClassName="bg-black/50 backdrop-blur-[1px]"
      panelClassName="flex flex-col w-full max-w-5xl max-h-[90dvh] rounded-2xl border border-border bg-background shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border/60">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-primary/10 text-primary">
            <Scale className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2
              id={titleId}
              className="text-base font-bold text-foreground leading-tight"
            >
              Compare Torrents ({displayedItems.length})
            </h2>
            {wasCapped && (
              <p className="text-xs text-muted-foreground">
                Showing first {MAX_COMPARE_ITEMS} of {items.length} selected
                releases
              </p>
            )}
          </div>
        </div>

        <Button
          ref={closeBtnRef}
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Close comparison modal"
          className="h-9 w-9 rounded-full"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      {/* Scrollable Comparison Table */}
      <div className="flex-1 overflow-auto p-4 sm:p-5">
        <table className="w-full min-w-[600px] border-collapse text-xs">
          <caption className="sr-only">
            Side-by-side comparison of {displayedItems.length} selected torrents
          </caption>
          <thead>
            <tr className="border-b border-border/60">
              <th
                scope="col"
                className="w-32 py-2.5 pr-3 text-left font-bold uppercase tracking-wider text-muted-foreground align-top"
              >
                Attribute
              </th>
              {displayedItems.map((item, idx) => (
                <th
                  key={`${getRowId(item)}-${idx}`}
                  scope="col"
                  className="py-2.5 px-3 text-left font-bold text-foreground align-top min-w-[180px]"
                >
                  <p
                    className="text-xs font-bold leading-snug line-clamp-3 break-words"
                    title={item.Title}
                  >
                    {item.Title}
                  </p>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            <tr>
              <th
                scope="row"
                className="py-2.5 pr-3 text-left font-semibold text-muted-foreground"
              >
                Seeds / Leechers
              </th>
              {displayedItems.map((item, idx) => {
                const isBest = winners.seeds.has(idx);
                return (
                  <td
                    key={`seeds-${idx}`}
                    className={`py-2.5 px-3 font-mono tabular-nums ${isBest ? "bg-badge-success-soft/35" : ""}`}
                  >
                    <span className="font-bold text-primary">
                      {item.Seeders}
                    </span>
                    <span className="mx-1 text-muted-foreground">/</span>
                    <span className="text-muted-foreground">
                      {item.Leechers ?? "--"}
                    </span>
                    {isBest && <BestCue />}
                  </td>
                );
              })}
            </tr>
            <tr>
              <th
                scope="row"
                className="py-2.5 pr-3 text-left font-semibold text-muted-foreground"
              >
                Size
              </th>
              {displayedItems.map((item, idx) => {
                const isBest = winners.size.has(idx);
                return (
                  <td
                    key={`size-${idx}`}
                    className={`py-2.5 px-3 font-mono tabular-nums font-semibold text-foreground ${isBest ? "bg-badge-success-soft/35" : ""}`}
                  >
                    {convertSizeToGB(item.Size)}
                    {isBest && <BestCue />}
                  </td>
                );
              })}
            </tr>
            <tr>
              <th
                scope="row"
                className="py-2.5 pr-3 text-left font-semibold text-muted-foreground"
              >
                Age
              </th>
              {displayedItems.map((item, idx) => {
                const isBest = winners.age.has(idx);
                return (
                  <td
                    key={`age-${idx}`}
                    className={`py-2.5 px-3 font-mono tabular-nums text-muted-foreground ${isBest ? "bg-badge-success-soft/35" : ""}`}
                  >
                    {formatRelativeAge(item.PublishDate) ?? "--"}
                    {isBest && <BestCue />}
                  </td>
                );
              })}
            </tr>
            <tr>
              <th
                scope="row"
                className="py-2.5 pr-3 text-left font-semibold text-muted-foreground"
              >
                Grabs
              </th>
              {displayedItems.map((item, idx) => {
                const isBest = winners.grabs.has(idx);
                return (
                  <td
                    key={`grabs-${idx}`}
                    className={`py-2.5 px-3 font-mono tabular-nums text-muted-foreground ${isBest ? "bg-badge-success-soft/35" : ""}`}
                  >
                    {item.Grabs !== null && item.Grabs !== undefined
                      ? item.Grabs.toLocaleString()
                      : "--"}
                    {isBest && <BestCue />}
                  </td>
                );
              })}
            </tr>
            <tr>
              <th
                scope="row"
                className="py-2.5 pr-3 text-left font-semibold text-muted-foreground"
              >
                Volume Factors
              </th>
              {displayedItems.map((item, idx) => {
                const isBest = winners.volume.has(idx);
                return (
                  <td
                    key={`vol-${idx}`}
                    className={`py-2.5 px-3 ${isBest ? "bg-badge-success-soft/35" : ""}`}
                  >
                    {item.DownloadVolumeFactor === 0 ? (
                      <Badge variant="success" className="text-[11px]">
                        {formatVolumeFactor(item)}
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground font-mono">
                        {formatVolumeFactor(item)}
                      </span>
                    )}
                    {isBest && <BestCue />}
                  </td>
                );
              })}
            </tr>
            <tr>
              <th
                scope="row"
                className="py-2.5 pr-3 text-left font-semibold text-muted-foreground"
              >
                Minimum Ratio
              </th>
              {displayedItems.map((item, idx) => {
                const isBest = winners.minRatio.has(idx);
                return (
                  <td
                    key={`ratio-${idx}`}
                    className={`py-2.5 px-3 font-mono tabular-nums text-muted-foreground ${isBest ? "bg-badge-success-soft/35" : ""}`}
                  >
                    {item.MinimumRatio !== null &&
                    item.MinimumRatio !== undefined
                      ? item.MinimumRatio
                      : "--"}
                    {isBest && <BestCue />}
                  </td>
                );
              })}
            </tr>
            <tr>
              <th
                scope="row"
                className="py-2.5 pr-3 text-left font-semibold text-muted-foreground"
              >
                Min Seed Time
              </th>
              {displayedItems.map((item, idx) => {
                const isBest = winners.minSeedTime.has(idx);
                return (
                  <td
                    key={`seedtime-${idx}`}
                    className={`py-2.5 px-3 font-mono tabular-nums text-muted-foreground ${isBest ? "bg-badge-success-soft/35" : ""}`}
                  >
                    {formatSeedTimeShort(item.MinimumSeedTime)}
                    {isBest && <BestCue />}
                  </td>
                );
              })}
            </tr>
            <tr>
              <th
                scope="row"
                className="py-2.5 pr-3 text-left font-semibold text-muted-foreground"
              >
                Files
              </th>
              {displayedItems.map((item, idx) => (
                <td
                  key={`files-${idx}`}
                  className="py-2.5 px-3 font-mono tabular-nums text-muted-foreground"
                >
                  {item.Files !== null && item.Files !== undefined
                    ? item.Files.toLocaleString()
                    : "--"}
                </td>
              ))}
            </tr>
            <tr>
              <th
                scope="row"
                className="py-2.5 pr-3 text-left font-semibold text-muted-foreground"
              >
                Release Group
              </th>
              {displayedItems.map((item, idx) => {
                const parsed = getParsedRelease(item);
                return (
                  <td
                    key={`group-${idx}`}
                    className="py-2.5 px-3 font-mono text-foreground/90"
                  >
                    {parsed.releaseGroup ?? "--"}
                  </td>
                );
              })}
            </tr>
            <tr>
              <th
                scope="row"
                className="py-2.5 pr-3 text-left font-semibold text-muted-foreground"
              >
                Indexer
              </th>
              {displayedItems.map((item, idx) => {
                const mirrorCount = getResultMirrors(item).length;
                return (
                  <td key={`indexer-${idx}`} className="py-2.5 px-3">
                    <span className="font-semibold text-foreground">
                      {item.IndexerId}
                    </span>
                    {mirrorCount > 1 && (
                      <span className="ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">
                        +{mirrorCount - 1}
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
            <tr>
              <th
                scope="row"
                className="py-2.5 pr-3 text-left font-semibold text-muted-foreground"
              >
                Release Tags
              </th>
              {displayedItems.map((item, idx) => {
                const parsed = getParsedRelease(item);
                return (
                  <td key={`tags-${idx}`} className="py-2.5 px-3">
                    {parsed.badges.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {parsed.badges.map((badge) => (
                          <span
                            key={badge}
                            className="px-1.5 py-0.5 rounded bg-secondary text-[10px] font-semibold text-foreground/90"
                          >
                            {badge}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">--</span>
                    )}
                  </td>
                );
              })}
            </tr>
            <CompareActionsRow
              items={displayedItems}
              onCopy={onCopy}
              onSendToClient={onSendToClient}
              activeClientName={activeClientName}
              sendingKeys={sendingKeys}
              sentKeys={sentKeys}
              liveStatusByHash={liveStatusByHash}
              liveBadgeByHash={liveBadgeByHash}
            />
          </tbody>
        </table>
      </div>
    </ModalDialog>
  );
}
