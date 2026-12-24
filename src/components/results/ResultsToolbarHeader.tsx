import {
  type RefObject,
  memo,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import {
  AlignJustify,
  BookmarkPlus,
  Check,
  CheckCheck,
  Keyboard,
  Link2,
  Rows3,
  Search,
  ShieldAlert,
  ShieldOff,
  SlidersHorizontal,
  Sparkles,
  Trophy,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { Select } from "@/components/ui/select";
import { StatusDisclosurePopover } from "@/components/ui/status-disclosure-popover";
import type { SortDirection, SortField } from "@/hooks/useUrlSearchState";
import { QUALITY_PRESETS, type QualityProfile } from "@/lib/qualityProfiles";
import type { QualityPresetId } from "@/types/search";

interface ResultsToolbarHeaderProps {
  headingId: string;
  isAnyFilterActive: boolean;
  totalResults: number;
  unfilteredCount: number;
  isMobile: boolean;
  sortField: SortField;
  sortDirection: SortDirection;
  qualityPreset?: QualityPresetId | undefined;
  onQualityPresetChange?: ((preset: QualityPresetId) => void) | undefined;
  qualityProfiles?: readonly QualityProfile[] | undefined;
  onOpenStudio?: ((tab: "profiles" | "rules" | "hidden") => void) | undefined;
  hasActiveReleaseRules?: boolean | undefined;
  bypassReleaseRules?: boolean | undefined;
  blockedByRulesCount?: number | undefined;
  onToggleBypassReleaseRules?: (() => void) | undefined;
  hasSavedSearchBaseline?: boolean | undefined;
  canMarkSavedSearchSeen?: boolean | undefined;
  unseenCount?: number | undefined;
  newOnly?: boolean | undefined;
  onToggleNewOnly?: (() => void) | undefined;
  onMarkSavedSearchSeen?: (() => void) | undefined;
  rowDensity?: "comfortable" | "compact" | undefined;
  onToggleRowDensity?: (() => void) | undefined;
  hasPublishDates: boolean;
  selectedIndexerFilterCount: number;
  hasSaveSearch: boolean;
  searchSaved: boolean;
  saveSearchBtnRef: RefObject<HTMLButtonElement | null>;
  onToggleSaveSearchForm: () => void;
  hasCopySearchLink: boolean;
  linkCopied: boolean;
  onCopySearchLink: () => void;
  shortcutsBtnRef: RefObject<HTMLButtonElement | null>;
  onOpenShortcuts: () => void;
  onSort: (field: SortField) => void;
}

const MARK_SEEN_BLOCKED_REASON =
  "All indexers must finish cleanly before updating the baseline";

export const ResultsToolbarHeader = memo(function ResultsToolbarHeader({
  headingId,
  isAnyFilterActive,
  totalResults,
  unfilteredCount,
  isMobile,
  sortField,
  sortDirection,
  qualityPreset = "balanced_1080p",
  onQualityPresetChange,
  qualityProfiles,
  onOpenStudio,
  hasActiveReleaseRules = false,
  bypassReleaseRules = false,
  blockedByRulesCount = 0,
  onToggleBypassReleaseRules,
  hasSavedSearchBaseline = false,
  canMarkSavedSearchSeen = true,
  unseenCount = 0,
  newOnly = false,
  onToggleNewOnly,
  onMarkSavedSearchSeen,
  rowDensity = "comfortable",
  onToggleRowDensity,
  hasPublishDates,
  selectedIndexerFilterCount,
  hasSaveSearch,
  searchSaved,
  saveSearchBtnRef,
  onToggleSaveSearchForm,
  hasCopySearchLink,
  linkCopied,
  onCopySearchLink,
  shortcutsBtnRef,
  onOpenShortcuts,
  onSort,
}: ResultsToolbarHeaderProps) {
  const [markSeenStatusOpen, setMarkSeenStatusOpen] = useState(false);
  const markSeenBtnRef = useRef<HTMLButtonElement>(null);
  const markSeenPopoverId = useId();

  useEffect(() => {
    if (canMarkSavedSearchSeen) {
      setMarkSeenStatusOpen(false);
    }
  }, [canMarkSavedSearchSeen]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2.5 flex-wrap">
        <SectionHeading
          id={headingId}
          as="h2"
          icon={<Search className="h-4 w-4 text-primary" />}
          iconContainerClassName="p-1.5 sm:p-2 bg-primary/10 rounded-lg"
          headingClassName="text-xs sm:text-sm text-foreground/90"
        >
          Results
        </SectionHeading>
        <span className="rounded-md bg-secondary/70 px-2.5 py-0.5 text-xs font-semibold text-muted-foreground font-mono tabular-nums">
          {isAnyFilterActive
            ? `Showing ${totalResults.toLocaleString()} of ${unfilteredCount.toLocaleString()}`
            : `(${totalResults.toLocaleString()})`}
        </span>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {/* Desktop Best Match, Relevance & Age sort pills */}
        {!isMobile && (
          <div
            role="group"
            aria-label="Additional sort options"
            className="hidden sm:inline-flex items-center gap-1"
          >
            <button
              type="button"
              aria-pressed={sortField === "BestMatch"}
              onClick={() => onSort("BestMatch")}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                sortField === "BestMatch"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground border-control-border hover:text-foreground hover:border-control-border-primary"
              }`}
            >
              <Trophy className="h-3 w-3" aria-hidden="true" />
              Best Match
              {sortField === "BestMatch" && (
                <span aria-hidden="true">
                  {sortDirection === "asc" ? "↑" : "↓"}
                </span>
              )}
            </button>
            {sortField === "BestMatch" && onQualityPresetChange && (
              <>
                <Select
                  size="pill"
                  aria-label="Quality ranking preset"
                  value={qualityPreset}
                  onChange={(e) =>
                    onQualityPresetChange(e.target.value as QualityPresetId)
                  }
                  className="h-6 border-control-border-primary bg-primary/5 py-0"
                >
                  {(qualityProfiles ?? QUALITY_PRESETS).map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.label}
                    </option>
                  ))}
                </Select>
                {onOpenStudio && (
                  <button
                    type="button"
                    onClick={() => onOpenStudio("profiles")}
                    title="Customize quality profiles and release rules"
                    className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold border border-control-border bg-background text-muted-foreground hover:text-foreground hover:border-control-border-primary transition-colors"
                  >
                    <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                    <span>Customize</span>
                  </button>
                )}
              </>
            )}
            <button
              type="button"
              aria-pressed={sortField === "Relevance"}
              onClick={() => onSort("Relevance")}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                sortField === "Relevance"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground border-control-border hover:text-foreground hover:border-control-border-primary"
              }`}
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Relevance
              {sortField === "Relevance" && (
                <span aria-hidden="true">
                  {sortDirection === "asc" ? "↑" : "↓"}
                </span>
              )}
            </button>
            {hasPublishDates && (
              <button
                type="button"
                aria-pressed={sortField === "PublishDate"}
                onClick={() => onSort("PublishDate")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                  sortField === "PublishDate"
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground border-control-border hover:text-foreground hover:border-control-border-primary"
                }`}
              >
                Age
                {sortField === "PublishDate" && (
                  <span aria-hidden="true">
                    {sortDirection === "asc" ? "↑" : "↓"}
                  </span>
                )}
              </button>
            )}
          </div>
        )}

        {!isMobile && onToggleRowDensity && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={rowDensity === "compact"}
            title={
              rowDensity === "compact"
                ? "Row density: Compact (click for Comfortable)"
                : "Row density: Comfortable (click for Compact)"
            }
            onClick={onToggleRowDensity}
            className={`relative hidden sm:inline-flex h-7 px-2 text-[11px] font-semibold rounded-full border gap-1 ${
              rowDensity === "compact"
                ? "border-control-border-primary bg-primary/10 text-primary"
                : "border-control-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {rowDensity === "compact" ? (
              <AlignJustify className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Rows3 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="sr-only lg:not-sr-only lg:inline">Compact</span>{" "}
            <span className="sr-only">row density</span>
          </Button>
        )}

        {hasSavedSearchBaseline && onToggleNewOnly && (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              aria-pressed={newOnly}
              onClick={onToggleNewOnly}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                newOnly
                  ? "bg-badge-success text-badge-success-foreground border-badge-success"
                  : "bg-badge-success-soft text-badge-success-soft-foreground border-badge-success-soft-border hover:bg-badge-success-soft/80"
              }`}
            >
              <span>New only</span>
              <span className="font-mono tabular-nums">({unseenCount})</span>
            </button>
            {unseenCount > 0 && onMarkSavedSearchSeen && (
              <>
                <Button
                  ref={markSeenBtnRef}
                  type="button"
                  variant="outline"
                  size="sm"
                  ariaDisabled={!canMarkSavedSearchSeen}
                  description={
                    canMarkSavedSearchSeen
                      ? undefined
                      : MARK_SEEN_BLOCKED_REASON
                  }
                  aria-expanded={
                    canMarkSavedSearchSeen ? undefined : markSeenStatusOpen
                  }
                  aria-controls={
                    !canMarkSavedSearchSeen && markSeenStatusOpen
                      ? markSeenPopoverId
                      : undefined
                  }
                  title={
                    canMarkSavedSearchSeen
                      ? "Mark current results as seen"
                      : MARK_SEEN_BLOCKED_REASON
                  }
                  onClick={() => {
                    if (canMarkSavedSearchSeen) {
                      onMarkSavedSearchSeen();
                    }
                  }}
                  onDisabledClick={() => setMarkSeenStatusOpen((prev) => !prev)}
                  className="h-7 px-2 text-[11px] font-semibold rounded-full gap-1 border-control-border"
                >
                  <CheckCheck className="h-3 w-3" aria-hidden="true" />
                  <span>Mark seen</span>
                </Button>
                <StatusDisclosurePopover
                  open={!canMarkSavedSearchSeen && markSeenStatusOpen}
                  onClose={() => setMarkSeenStatusOpen(false)}
                  triggerRef={markSeenBtnRef}
                  id={markSeenPopoverId}
                  title="Mark seen unavailable"
                  description={MARK_SEEN_BLOCKED_REASON}
                  align="right"
                />
              </>
            )}
          </div>
        )}

        {hasActiveReleaseRules && onToggleBypassReleaseRules && (
          <button
            type="button"
            aria-pressed={bypassReleaseRules}
            onClick={onToggleBypassReleaseRules}
            title={
              bypassReleaseRules
                ? "Global release rules bypassed — click to re-enable"
                : "Global release rules active — click to bypass temporarily"
            }
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
              bypassReleaseRules
                ? "border-badge-warning-soft-border bg-badge-warning-soft text-badge-warning-soft-foreground"
                : "border-control-border bg-secondary/40 text-muted-foreground hover:text-foreground"
            }`}
          >
            {bypassReleaseRules ? (
              <ShieldOff className="h-3 w-3" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
            )}
            <span>
              {bypassReleaseRules
                ? "Rules bypassed"
                : blockedByRulesCount > 0
                  ? `${blockedByRulesCount} blocked`
                  : "Rules on"}
            </span>
          </button>
        )}

        {selectedIndexerFilterCount > 0 && (
          <span className="text-[10px] sm:text-[11px] font-bold tracking-wide text-primary bg-primary/10 px-2.5 py-1 rounded-full border border-primary/20">
            {selectedIndexerFilterCount} indexer
            {selectedIndexerFilterCount > 1 ? "s" : ""} filtered
          </span>
        )}

        {hasSaveSearch && (
          <Button
            ref={saveSearchBtnRef}
            type="button"
            variant="outline"
            size="sm"
            onClick={onToggleSaveSearchForm}
            className="h-7 px-2.5 text-[11px] font-semibold rounded-full gap-1.5 border-control-border"
          >
            {searchSaved ? (
              <>
                <Check
                  className="h-3 w-3 text-badge-success"
                  aria-hidden="true"
                />
                <span>Saved</span>
              </>
            ) : (
              <>
                <BookmarkPlus className="h-3 w-3" aria-hidden="true" />
                <span className="hidden sm:inline">Save search</span>
                <span className="sm:hidden">Save</span>
              </>
            )}
          </Button>
        )}

        {hasCopySearchLink && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCopySearchLink}
            className="h-7 px-2.5 text-[11px] font-semibold rounded-full gap-1.5 border-control-border"
          >
            {linkCopied ? (
              <>
                <Check
                  className="h-3 w-3 text-badge-success"
                  aria-hidden="true"
                />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Link2 className="h-3 w-3" aria-hidden="true" />
                <span className="hidden sm:inline">Copy search link</span>
                <span className="sm:hidden">Share</span>
              </>
            )}
          </Button>
        )}

        <Button
          ref={shortcutsBtnRef}
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts (?)"
          onClick={onOpenShortcuts}
          className="hidden sm:inline-flex h-7 px-2 text-xs font-mono font-bold rounded-full border border-control-border text-muted-foreground hover:text-foreground"
        >
          <Keyboard className="h-3.5 w-3.5 mr-1" aria-hidden="true" />?
        </Button>
      </div>
    </div>
  );
});
