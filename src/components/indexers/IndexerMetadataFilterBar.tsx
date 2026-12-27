import { type RefObject, useLayoutEffect, useRef } from "react";

import { CheckCircle2, Loader2, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type { IndexerBatchRunState } from "@/hooks/useIndexerBatchTest";
import type { CapabilityFilterKey } from "@/lib/indexerCapabilities";

import {
  INDEXER_HEALTH_FILTER_LABELS,
  INDEXER_HEALTH_FILTER_ORDER,
  type IndexerHealthFilter,
} from "./indexerUtils";

export interface TrackerTypeOption {
  value: string;
  label: string;
  count: number;
}

export interface LanguageOption {
  value: string;
  count: number;
}

export interface CapabilityOption {
  value: CapabilityFilterKey;
  label: string;
  count: number;
}

export interface IndexerMetadataFilterBarProps {
  typeOptions: readonly TrackerTypeOption[];
  languageOptions: readonly LanguageOption[];
  capabilityOptions?: readonly CapabilityOption[] | undefined;
  healthCounts: Record<IndexerHealthFilter, number>;
  totalWithHealth: number;
  selectedType: string | null;
  selectedLanguage: string | null;
  selectedCapability?: CapabilityFilterKey | null | undefined;
  selectedHealth: IndexerHealthFilter | null;
  isFiltered: boolean;
  onSelectType: (value: string | null) => void;
  onSelectLanguage: (value: string | null) => void;
  onSelectCapability?:
    ((value: CapabilityFilterKey | null) => void) | undefined;
  onSelectHealth: (value: IndexerHealthFilter | null) => void;
  onClearFilters: () => void;
  batchState: IndexerBatchRunState;
  onCancelBatchTest: () => void;
  testFilteredBtnRef?: RefObject<HTMLButtonElement | null> | undefined;
  filterInputRef?: RefObject<HTMLInputElement | null> | undefined;
}

export function IndexerMetadataFilterBar({
  typeOptions,
  languageOptions,
  capabilityOptions = [],
  healthCounts,
  totalWithHealth,
  selectedType,
  selectedLanguage,
  selectedCapability = null,
  selectedHealth,
  isFiltered,
  onSelectType,
  onSelectLanguage,
  onSelectCapability,
  onSelectHealth,
  onClearFilters,
  batchState,
  onCancelBatchTest,
  testFilteredBtnRef,
  filterInputRef,
}: IndexerMetadataFilterBarProps) {
  const showTypeFilter = typeOptions.length >= 2 || selectedType !== null;
  const showLanguageFilter =
    languageOptions.length >= 2 || selectedLanguage !== null;
  const showCapabilityFilter =
    Boolean(onSelectCapability) &&
    (capabilityOptions.length > 0 || selectedCapability !== null);
  const showHealthFilter = totalWithHealth > 0 || selectedHealth !== null;

  const isBatchRunning = batchState.status === "running";
  const wasBatchRunningRef = useRef(isBatchRunning);
  const cancelFocusedRef = useRef(false);
  const { scheduleFocus } = useFocusRestoration();

  useLayoutEffect(() => {
    const wasRunning = wasBatchRunningRef.current;
    wasBatchRunningRef.current = isBatchRunning;
    if (wasRunning && !isBatchRunning && cancelFocusedRef.current) {
      cancelFocusedRef.current = false;
      scheduleFocus(() => [
        testFilteredBtnRef?.current,
        filterInputRef?.current,
      ]);
    }
  }, [filterInputRef, isBatchRunning, scheduleFocus, testFilteredBtnRef]);

  const handleCancelClick = () => {
    cancelFocusedRef.current = false;
    onCancelBatchTest();
    scheduleFocus(() => [testFilteredBtnRef?.current, filterInputRef?.current]);
  };
  const progressPct =
    batchState.progress.total > 0
      ? Math.round(
          (batchState.progress.completed / batchState.progress.total) * 100
        )
      : 0;

  return (
    <>
      {(showTypeFilter ||
        showLanguageFilter ||
        showCapabilityFilter ||
        showHealthFilter ||
        isFiltered) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {showTypeFilter && (
              <Select
                size="pill"
                aria-label="Filter indexers by tracker type"
                value={selectedType ?? ""}
                onChange={(e) =>
                  onSelectType(e.target.value ? e.target.value : null)
                }
                className={`min-h-[44px] px-3 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  selectedType
                    ? "bg-primary/10 border-control-border-primary text-primary"
                    : "bg-secondary/40 border-control-border text-foreground/80"
                }`}
              >
                <option value="">Type: All Types</option>
                {typeOptions.map(({ value, label, count }) => (
                  <option key={value} value={value}>
                    Type: {label} ({count})
                  </option>
                ))}
              </Select>
            )}

            {showLanguageFilter && (
              <Select
                size="pill"
                aria-label="Filter indexers by language"
                value={selectedLanguage ?? ""}
                onChange={(e) =>
                  onSelectLanguage(e.target.value ? e.target.value : null)
                }
                className={`min-h-[44px] px-3 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  selectedLanguage
                    ? "bg-primary/10 border-control-border-primary text-primary"
                    : "bg-secondary/40 border-control-border text-foreground/80"
                }`}
              >
                <option value="">Language: All Languages</option>
                {languageOptions.map(({ value, count }) => (
                  <option key={value} value={value}>
                    Language: {value} ({count})
                  </option>
                ))}
              </Select>
            )}

            {showCapabilityFilter && onSelectCapability && (
              <Select
                size="pill"
                aria-label="Filter indexers by search capability"
                value={selectedCapability ?? ""}
                onChange={(e) =>
                  onSelectCapability(
                    e.target.value
                      ? (e.target.value as CapabilityFilterKey)
                      : null
                  )
                }
                className={`min-h-[44px] px-3 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  selectedCapability
                    ? "bg-primary/10 border-control-border-primary text-primary"
                    : "bg-secondary/40 border-control-border text-foreground/80"
                }`}
              >
                <option value="">Capability: All</option>
                {capabilityOptions.map(({ value, label, count }) => (
                  <option key={value} value={value}>
                    Capability: {label} ({count})
                  </option>
                ))}
              </Select>
            )}

            {showHealthFilter && (
              <Select
                size="pill"
                aria-label="Filter indexers by health status"
                value={selectedHealth ?? ""}
                onChange={(e) =>
                  onSelectHealth(
                    e.target.value
                      ? (e.target.value as IndexerHealthFilter)
                      : null
                  )
                }
                className={`min-h-[44px] px-3 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  selectedHealth
                    ? "bg-primary/10 border-control-border-primary text-primary"
                    : "bg-secondary/40 border-control-border text-foreground/80"
                }`}
              >
                <option value="">Health: All Health</option>
                {INDEXER_HEALTH_FILTER_ORDER.map((bucket) => (
                  <option key={bucket} value={bucket}>
                    Health: {INDEXER_HEALTH_FILTER_LABELS[bucket]} (
                    {healthCounts[bucket]})
                  </option>
                ))}
              </Select>
            )}
          </div>

          {isFiltered && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClearFilters}
              className="min-h-[44px] px-3 text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary"
            >
              Clear filters
            </Button>
          )}
        </div>
      )}

      {batchState.status !== "idle" && (
        <div className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {isBatchRunning ? (
              <Loader2
                className="h-4 w-4 text-primary animate-spin shrink-0"
                aria-hidden="true"
              />
            ) : batchState.status === "cancelled" ? (
              <XCircle
                className="h-4 w-4 text-muted-foreground shrink-0"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="h-4 w-4 text-badge-success shrink-0"
                aria-hidden="true"
              />
            )}
            <span className="text-xs font-semibold text-foreground whitespace-nowrap">
              {isBatchRunning
                ? `Testing ${batchState.progress.completed} of ${batchState.progress.total} indexers`
                : batchState.status === "cancelled"
                  ? `Cancelled (${batchState.progress.completed} of ${batchState.progress.total} tested)`
                  : `Tested ${batchState.progress.completed} of ${batchState.progress.total} indexers`}{" "}
              · {batchState.progress.passed} passed ·{" "}
              {batchState.progress.failed} failed
            </span>
            {isBatchRunning && (
              <div
                className="flex-1 min-w-[80px] max-w-xs h-1.5 bg-border/60 rounded-full overflow-hidden"
                aria-hidden="true"
              >
                <div
                  className="h-full bg-primary rounded-full transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}
          </div>
          {isBatchRunning && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onFocus={() => {
                cancelFocusedRef.current = true;
              }}
              onBlur={() => {
                cancelFocusedRef.current = false;
              }}
              onClick={handleCancelClick}
              className="min-h-[44px] px-3.5 rounded-full text-xs font-semibold shrink-0 focus-visible:ring-2 focus-visible:ring-primary"
            >
              Cancel
            </Button>
          )}
        </div>
      )}
    </>
  );
}
