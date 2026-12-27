import { useEffect, useRef } from "react";

import { Layers, Rows3, Rows4 } from "lucide-react";

import {
  MobileSortModal,
  type SortOption,
} from "@/components/ui/MobileSortModal";
import { Select } from "@/components/ui/select";
import { ToggleButton } from "@/components/ui/toggle-button";
import type { SortDirection, SortField } from "@/hooks/useUrlSearchState";
import { QUALITY_PRESETS } from "@/lib/qualityProfiles";
import type { QualityPresetId } from "@/types/search";

const MOBILE_SORT_OPTIONS: SortOption[] = [
  { key: "BestMatch", label: "Best Match" },
  { key: "Seeders", label: "Seeds" },
  { key: "Size", label: "Size" },
  { key: "Title", label: "Title" },
  { key: "Relevance", label: "Relevance" },
  { key: "PublishDate", label: "Age" },
];

interface MobileSortBarProps {
  allVisibleSelected: boolean;
  someVisibleSelected: boolean;
  onToggleSelectAll: () => void;
  sortField: SortField;
  sortDirection: SortDirection;
  onSortSelect: (field: SortField, direction: SortDirection) => void;
  qualityPreset?: QualityPresetId | undefined;
  onQualityPresetChange?: ((preset: QualityPresetId) => void) | undefined;
  rowDensity?: "compact" | "comfortable" | undefined;
  onToggleRowDensity?: (() => void) | undefined;
  groupByQuality?: boolean | undefined;
  onToggleGroupByQuality?: (() => void) | undefined;
}

export function MobileSortBar({
  allVisibleSelected,
  someVisibleSelected,
  onToggleSelectAll,
  sortField,
  sortDirection,
  onSortSelect,
  qualityPreset,
  onQualityPresetChange,
  rowDensity = "comfortable",
  onToggleRowDensity,
  groupByQuality = false,
  onToggleGroupByQuality,
}: MobileSortBarProps) {
  const mobileSelectAllRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mobileSelectAllRef.current) {
      mobileSelectAllRef.current.indeterminate = someVisibleSelected;
    }
  }, [someVisibleSelected]);

  const mobileSortLabel =
    MOBILE_SORT_OPTIONS.find((opt) => opt.key === sortField)?.label ??
    sortField;

  return (
    <div className="flex flex-wrap justify-between items-center gap-2 px-3 py-2 border-b border-border/40 bg-muted/20">
      <label className="inline-flex items-center gap-2 min-h-[36px] cursor-pointer text-xs font-semibold text-foreground">
        <input
          ref={mobileSelectAllRef}
          type="checkbox"
          checked={allVisibleSelected}
          onChange={onToggleSelectAll}
          aria-label="Select all visible results"
          className="h-4 w-4 rounded border-2 border-muted-foreground/80 accent-primary cursor-pointer"
        />
        <span>Select all</span>
      </label>

      <div className="flex flex-wrap items-center gap-1.5">
        {sortField === "BestMatch" &&
          qualityPreset &&
          onQualityPresetChange && (
            <Select
              size="pill"
              aria-label="Quality ranking profile"
              value={qualityPreset}
              onChange={(e) =>
                onQualityPresetChange(e.target.value as QualityPresetId)
              }
              className="h-8 px-2.5"
            >
              {QUALITY_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </Select>
          )}
        {onToggleGroupByQuality && (
          <ToggleButton
            variant="outline"
            size="sm"
            onClick={onToggleGroupByQuality}
            label="Group by quality"
            title={
              groupByQuality
                ? "Switch to flat results list"
                : "Group results by quality tier"
            }
            pressed={groupByQuality}
            className="h-8 rounded-full px-2.5 text-[11px] font-semibold"
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          </ToggleButton>
        )}
        {onToggleRowDensity && (
          <ToggleButton
            variant="outline"
            size="sm"
            onClick={onToggleRowDensity}
            label="Compact row density"
            title={
              rowDensity === "compact"
                ? "Switch to comfortable row density"
                : "Switch to compact row density"
            }
            pressed={rowDensity === "compact"}
            className="h-8 rounded-full px-2.5 text-[11px] font-semibold"
          >
            {rowDensity === "compact" ? (
              <Rows3 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Rows4 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </ToggleButton>
        )}
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          Sort: <strong className="text-foreground">{mobileSortLabel}</strong> (
          {sortDirection.toUpperCase()})
        </span>
        <MobileSortModal
          currentSort={sortField}
          currentDirection={sortDirection}
          onSort={(f, d) => onSortSelect(f as SortField, d)}
          options={MOBILE_SORT_OPTIONS}
        />
      </div>
    </div>
  );
}
