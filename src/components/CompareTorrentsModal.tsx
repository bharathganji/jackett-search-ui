import { useEffect, useId, useMemo, useRef, useState } from "react";

import { Scale, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  type FocusTargetCandidate,
  useFocusRestoration,
} from "@/hooks/useFocusRestoration";
import type { DownloadTorrentItem } from "@/lib/api";
import { allValuesEqual, computeCompareWinners } from "@/lib/compareUtils";
import type { LiveStatusBadge } from "@/lib/downloadStatus";
import {
  type QualityProfile,
  prepareQualityProfileTerms,
  scoreResultForQualityProfile,
} from "@/lib/qualityProfiles";
import { getResultKey, getResultMirrors, getRowId } from "@/lib/searchUtils";
import type { JackettSearchResult } from "@/types/search";

import { CompareActionsRow } from "./compare/CompareActionsRow";
import { buildCompareRows } from "./compare/buildCompareRows";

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
  activeQualityProfile?: QualityProfile | undefined;
  onRemoveItem?: ((key: string) => void) | undefined;
  restoreFocusTo?: FocusTargetCandidate | FocusTargetCandidate[] | undefined;
}

function BestCue() {
  return (
    <span className="ml-1.5 inline-flex items-center rounded px-1 py-0.5 text-[10px] font-bold bg-badge-success-soft text-badge-success-soft-foreground border border-badge-success-soft-border">
      Best
    </span>
  );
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
  activeQualityProfile,
  onRemoveItem,
  restoreFocusTo,
}: CompareTorrentsModalProps) {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const removeBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const { scheduleListFocus } = useFocusRestoration();
  const [showDifferencesOnly, setShowDifferencesOnly] = useState(false);
  const [selectedMirrors, setSelectedMirrors] = useState<
    Record<string, number>
  >({});
  const [dismissedKeys, setDismissedKeys] = useState<Set<string>>(
    () => new Set()
  );

  useEffect(() => {
    if (open) {
      setDismissedKeys(new Set());
      setSelectedMirrors({});
      setShowDifferencesOnly(false);
    }
  }, [open]);

  const remainingItems = useMemo(
    () => items.filter((item) => !dismissedKeys.has(getResultKey(item))),
    [items, dismissedKeys]
  );

  const displayedBaseItems = useMemo(
    () => remainingItems.slice(0, MAX_COMPARE_ITEMS),
    [remainingItems]
  );

  const resolvedColumns = useMemo(
    () =>
      displayedBaseItems.map((item) => {
        const key = getResultKey(item);
        const mirrors = getResultMirrors(item);
        const rawIndex = selectedMirrors[key] ?? 0;
        const mirrorIndex =
          rawIndex >= 0 && rawIndex < mirrors.length ? rawIndex : 0;
        const active = mirrors[mirrorIndex] ?? item;
        return { key, base: item, mirrors, mirrorIndex, active };
      }),
    [displayedBaseItems, selectedMirrors]
  );

  const activeItems = useMemo(
    () => resolvedColumns.map((col) => col.active),
    [resolvedColumns]
  );

  const preparedProfileTerms = useMemo(
    () =>
      activeQualityProfile
        ? prepareQualityProfileTerms(activeQualityProfile)
        : undefined,
    [activeQualityProfile]
  );

  const profileScores = useMemo(() => {
    if (!activeQualityProfile) return null;
    return activeItems.map((item) =>
      Math.round(
        scoreResultForQualityProfile(
          item,
          activeQualityProfile,
          preparedProfileTerms
        )
      )
    );
  }, [activeItems, activeQualityProfile, preparedProfileTerms]);

  const winners = useMemo(
    () => computeCompareWinners(activeItems, activeQualityProfile),
    [activeItems, activeQualityProfile]
  );

  const isOpen = open && remainingItems.length >= 2;
  removeBtnRefs.current.length = resolvedColumns.length;
  if (!isOpen) return null;

  const wasCapped = remainingItems.length > MAX_COMPARE_ITEMS;

  const handleRemoveColumn = (key: string, index: number) => {
    onRemoveItem?.(key);
    const nextDismissed = new Set(dismissedKeys);
    nextDismissed.add(key);
    setDismissedKeys(nextDismissed);
    const nextRemaining = items.filter(
      (item) => !nextDismissed.has(getResultKey(item))
    );
    if (nextRemaining.length < 2) {
      onClose();
      return;
    }
    scheduleListFocus(
      () => removeBtnRefs.current,
      index,
      () => closeBtnRef.current
    );
  };

  const rows = buildCompareRows({
    activeItems,
    resolvedColumns,
    winners,
    activeQualityProfile,
    profileScores,
    onSelectMirror: (key, nextIdx) =>
      setSelectedMirrors((prev) => ({ ...prev, [key]: nextIdx })),
  });

  const visibleRows = showDifferencesOnly
    ? rows.filter((row) => !allValuesEqual(row.comparableValues))
    : rows;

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
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-border/60">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-primary/10 text-primary">
            <Scale className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2
              id={titleId}
              className="text-base font-bold text-foreground leading-tight"
            >
              Compare Torrents ({activeItems.length})
            </h2>
            {wasCapped && (
              <p className="text-xs text-muted-foreground">
                Showing first {MAX_COMPARE_ITEMS} of {remainingItems.length}{" "}
                selected releases
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground/85 cursor-pointer select-none rounded-full border border-control-border bg-secondary/40 px-2.5 py-1">
            <input
              type="checkbox"
              checked={showDifferencesOnly}
              onChange={(e) => setShowDifferencesOnly(e.target.checked)}
              className="accent-primary"
            />
            <span>Show differences only</span>
          </label>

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
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-label="Torrent comparison table"
        className="flex-1 overflow-auto p-4 sm:p-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-transparent focus-visible:ring-2 focus-visible:ring-ring"
      >
        <table className="w-full min-w-[600px] border-collapse text-xs">
          <caption className="sr-only">
            Side-by-side comparison of {activeItems.length} selected torrents
          </caption>
          <thead>
            <tr className="border-b border-border/60">
              <th
                scope="col"
                className="w-32 py-2.5 pr-3 text-left font-bold uppercase tracking-wider text-muted-foreground align-top"
              >
                Attribute
              </th>
              {resolvedColumns.map((col, idx) => (
                <th
                  key={`${getRowId(col.base)}-${idx}`}
                  scope="col"
                  className="py-2.5 px-3 text-left font-bold text-foreground align-top min-w-[180px]"
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <p
                      className="text-xs font-bold leading-snug line-clamp-3 break-words"
                      title={col.active.Title}
                    >
                      {col.active.Title}
                    </p>
                    <Button
                      ref={(el) => {
                        removeBtnRefs.current[idx] = el;
                      }}
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${col.active.Title} from comparison`}
                      title="Remove from comparison"
                      onClick={() => handleRemoveColumn(col.key, idx)}
                      className="h-6 w-6 rounded-full shrink-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10 -mr-1 -mt-0.5"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {visibleRows.length === 0 ? (
              <tr>
                <td
                  colSpan={activeItems.length + 1}
                  className="py-6 text-center text-xs text-muted-foreground"
                >
                  All compared attributes are identical across these releases.
                </td>
              </tr>
            ) : (
              visibleRows.map((row) => (
                <tr key={row.id}>
                  <th
                    scope="row"
                    className="py-2.5 pr-3 text-left font-semibold text-muted-foreground align-top"
                  >
                    {row.label}
                  </th>
                  {activeItems.map((item, idx) => {
                    const isBest = row.isWinner?.(idx) ?? false;
                    return (
                      <td
                        key={`${row.id}-${idx}`}
                        className={`py-2.5 px-3 align-top ${isBest ? "bg-badge-success-soft/35" : ""}`}
                      >
                        {row.renderCell(item, idx)}
                        {isBest && <BestCue />}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
            <CompareActionsRow
              items={activeItems}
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
