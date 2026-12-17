import type { RefObject } from "react";

import {
  AlignJustify,
  BookmarkPlus,
  Check,
  Keyboard,
  Link2,
  Rows3,
  Search,
  Sparkles,
  Trophy,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import type { SortDirection, SortField } from "@/hooks/useUrlSearchState";
import { QUALITY_PRESETS } from "@/lib/qualityProfiles";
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

export function ResultsToolbarHeader({
  headingId,
  isAnyFilterActive,
  totalResults,
  unfilteredCount,
  isMobile,
  sortField,
  sortDirection,
  qualityPreset = "balanced_1080p",
  onQualityPresetChange,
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
                  : "bg-background text-muted-foreground border-border/70 hover:text-foreground hover:border-primary/40"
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
              <select
                aria-label="Quality ranking preset"
                value={qualityPreset}
                onChange={(e) =>
                  onQualityPresetChange(e.target.value as QualityPresetId)
                }
                className="h-6 rounded-full border border-primary/40 bg-primary/5 pl-2.5 pr-6 text-[11px] font-semibold text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 cursor-pointer"
              >
                {QUALITY_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              aria-pressed={sortField === "Relevance"}
              onClick={() => onSort("Relevance")}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                sortField === "Relevance"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground border-border/70 hover:text-foreground hover:border-primary/40"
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
                    : "bg-background text-muted-foreground border-border/70 hover:text-foreground hover:border-primary/40"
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
            aria-label={
              rowDensity === "compact"
                ? "Switch to comfortable row density"
                : "Switch to compact row density"
            }
            title={
              rowDensity === "compact"
                ? "Row density: Compact (click for Comfortable)"
                : "Row density: Comfortable (click for Compact)"
            }
            onClick={onToggleRowDensity}
            className={`hidden sm:inline-flex h-7 px-2 text-[11px] font-semibold rounded-full border gap-1 ${
              rowDensity === "compact"
                ? "border-primary/50 bg-primary/10 text-primary"
                : "border-border/60 text-muted-foreground hover:text-foreground"
            }`}
          >
            {rowDensity === "compact" ? (
              <AlignJustify className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Rows3 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden lg:inline">
              {rowDensity === "compact" ? "Compact" : "Comfortable"}
            </span>
          </Button>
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
            className="h-7 px-2.5 text-[11px] font-semibold rounded-full gap-1.5 border-border/70"
          >
            {searchSaved ? (
              <>
                <Check
                  className="h-3 w-3 text-emerald-600 dark:text-emerald-400"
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
            className="h-7 px-2.5 text-[11px] font-semibold rounded-full gap-1.5 border-border/70"
          >
            {linkCopied ? (
              <>
                <Check
                  className="h-3 w-3 text-emerald-600 dark:text-emerald-400"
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
          className="hidden sm:inline-flex h-7 px-2 text-xs font-mono font-bold rounded-full border border-border/60 text-muted-foreground hover:text-foreground"
        >
          <Keyboard className="h-3.5 w-3.5 mr-1" aria-hidden="true" />?
        </Button>
      </div>
    </div>
  );
}
