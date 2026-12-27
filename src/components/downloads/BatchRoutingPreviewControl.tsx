import { useId, useMemo, useRef, useState } from "react";

import { ChevronDown, ChevronUp, RotateCcw, Route } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  PopoverDialog,
  type PopoverPlacement,
  type ResolvedPopoverPlacement,
} from "@/components/ui/popover-dialog";
import { PopoverTriggerButton } from "@/components/ui/popover-trigger";
import { ScrollableRegion } from "@/components/ui/scrollable-region";
import { Select } from "@/components/ui/select";
import { type DownloadClientInfo, MAX_DOWNLOAD_SEND_ITEMS } from "@/lib/api";
import {
  type BatchSendOverride,
  type ClientRoutingRules,
  type DownloadSendOverride,
  type GlobalDownloadDestinationPrefs,
  summarizeBatchRoutes,
} from "@/lib/downloadRouting";
import { convertSizeToGB } from "@/lib/searchUtils";
import type { JackettSearchResult } from "@/types/search";

function BatchCategoryInput(props: {
  id?: string | undefined;
  categories: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  if (props.categories.length > 0) {
    return (
      <Select
        id={props.id}
        size="sm"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        className="w-full text-xs"
      >
        <option value="">Default (none)</option>
        {props.categories.map((cat) => (
          <option key={cat} value={cat}>
            {cat}
          </option>
        ))}
      </Select>
    );
  }
  return (
    <Input
      id={props.id}
      size="sm"
      type="text"
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
      placeholder="e.g. movies, tv"
      className="text-xs"
    />
  );
}

export interface BatchRoutingPreviewControlProps {
  results: readonly JackettSearchResult[];
  activeClient: DownloadClientInfo;
  prefs: GlobalDownloadDestinationPrefs;
  routingRules?: ClientRoutingRules | undefined;
  batchOverride: BatchSendOverride | undefined;
  onBatchOverrideChange: (override: BatchSendOverride | undefined) => void;
  align?: "left" | "right" | undefined;
  placement?: PopoverPlacement | undefined;
}

export function BatchRoutingPreviewControl({
  results,
  activeClient,
  prefs,
  routingRules,
  batchOverride,
  onBatchOverrideChange,
  align = "left",
  placement = "auto",
}: BatchRoutingPreviewControlProps) {
  const [open, setOpen] = useState(false);
  const [resolvedPlacement, setResolvedPlacement] =
    useState<ResolvedPopoverPlacement>(placement === "top" ? "top" : "bottom");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();
  const pauseAllId = useId();
  const seqAllId = useId();
  const firstLastAllId = useId();
  const supportsPieceControls = activeClient.type !== "transmission";

  const summaries = useMemo(
    () =>
      summarizeBatchRoutes({
        results,
        client: activeClient,
        prefs,
        routingRules,
        batchOverride,
      }),
    [activeClient, batchOverride, prefs, results, routingRules]
  );

  if (results.length === 0) return null;

  const hasAnyOverride = Boolean(
    batchOverride &&
    (batchOverride.paused !== undefined && batchOverride.paused !== null
      ? true
      : batchOverride.sequentialDownload === true ||
          batchOverride.firstLastPiecePrio === true
        ? true
        : Object.keys(batchOverride.groupOverrides ?? {}).length > 0)
  );

  const requestCount = Math.max(
    1,
    Math.ceil(results.length / MAX_DOWNLOAD_SEND_ITEMS)
  );

  const compactSummary = summaries
    .slice(0, 3)
    .map(
      (s) =>
        `${s.label} → ${s.destination.category || s.destination.savePath || "Default"}`
    )
    .join(" · ");

  const updateGroupOverride = (
    groupKey: string,
    patch: Partial<DownloadSendOverride>
  ) => {
    const existingGroups = batchOverride?.groupOverrides ?? {};
    const nextGroup = { ...(existingGroups[groupKey] ?? {}), ...patch };
    onBatchOverrideChange({
      ...batchOverride,
      groupOverrides: {
        ...existingGroups,
        [groupKey]: nextGroup,
      },
    });
  };

  return (
    <div className="relative">
      <PopoverTriggerButton
        ref={triggerRef}
        open={open}
        controlsId={popoverId}
        variant="outline"
        size="sm"
        onClick={() => setOpen((v) => !v)}
        className="rounded-full h-8 px-3 text-xs font-medium gap-1.5 max-w-xs"
      >
        <Route
          className="h-3.5 w-3.5 text-primary shrink-0"
          aria-hidden="true"
        />
        <span className="truncate">{compactSummary}</span>
        {hasAnyOverride && (
          <Badge as="span" variant="info" className="text-[10px] px-1.5 py-0">
            Edited
          </Badge>
        )}
        {resolvedPlacement === "bottom" ? (
          <ChevronDown
            className={`h-3.5 w-3.5 text-muted-foreground shrink-0 transition-transform ${
              open ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        ) : (
          <ChevronUp
            className={`h-3.5 w-3.5 text-muted-foreground shrink-0 transition-transform ${
              open ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        )}
      </PopoverTriggerButton>

      <PopoverDialog
        open={open}
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
        id={popoverId}
        ariaLabel="Batch routing preview"
        placement={placement}
        align={align}
        onResolvedPlacementChange={setResolvedPlacement}
        className="w-[26rem] max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-background shadow-2xl z-50 p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2.5">
          <div>
            <p className="text-xs font-bold text-foreground">
              Batch Routing Preview
            </p>
            <p className="text-[11px] text-muted-foreground">
              {results.length} item{results.length === 1 ? "" : "s"} across{" "}
              {summaries.length} group{summaries.length === 1 ? "" : "s"}
            </p>
          </div>
          <Badge as="span" variant="info" className="text-[10px] shrink-0">
            {requestCount === 1
              ? "Single batch request"
              : `${requestCount} batch requests`}
          </Badge>
        </div>

        <ScrollableRegion
          aria-label="Batch routing groups"
          className="space-y-2 max-h-64 overflow-y-auto pr-0.5"
        >
          {summaries.map((group) => {
            const groupOv = batchOverride?.groupOverrides?.[group.groupKey];
            const categoryValue =
              groupOv?.category ?? group.destination.category ?? "";
            const savePathValue =
              groupOv?.savePath ?? group.destination.savePath ?? "";

            return (
              <fieldset
                key={group.groupKey}
                className="rounded-lg border border-border/70 bg-secondary/15 p-2.5 space-y-2"
              >
                <legend className="float-left w-full mb-1.5">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      {group.label}{" "}
                      <span className="text-muted-foreground font-mono">
                        ({group.count}
                        {group.totalBytes > 0
                          ? ` · ${convertSizeToGB(group.totalBytes)}`
                          : ""}
                        )
                      </span>
                    </span>
                    <Badge
                      as="span"
                      variant={
                        group.destination.source === "override"
                          ? "info"
                          : group.destination.source === "rule"
                            ? "successSoft"
                            : "secondary"
                      }
                      className="text-[10px] px-1.5 py-0 capitalize"
                    >
                      {group.destination.source}
                    </Badge>
                  </span>
                </legend>

                <div className="clear-both grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {activeClient.supports_categories && (
                    <FormField label="Category" density="compact">
                      {({ id }) => (
                        <BatchCategoryInput
                          id={id}
                          categories={activeClient.categories}
                          value={categoryValue}
                          onChange={(category) =>
                            updateGroupOverride(group.groupKey, { category })
                          }
                        />
                      )}
                    </FormField>
                  )}

                  {activeClient.supports_save_path && (
                    <FormField label="Save path" density="compact">
                      {({ id }) => (
                        <Input
                          id={id}
                          size="sm"
                          type="text"
                          value={savePathValue}
                          onChange={(e) =>
                            updateGroupOverride(group.groupKey, {
                              savePath: e.target.value,
                            })
                          }
                          placeholder={
                            activeClient.default_save_path || "/downloads"
                          }
                          className="font-mono text-[11px]"
                        />
                      )}
                    </FormField>
                  )}
                </div>
              </fieldset>
            );
          })}
        </ScrollableRegion>

        <div className="space-y-2 border-t border-border/60 pt-2.5">
          {supportsPieceControls && (
            <div className="flex flex-wrap items-center gap-3">
              <label
                htmlFor={seqAllId}
                className="inline-flex min-h-6 items-center gap-1.5 text-xs text-foreground cursor-pointer select-none"
              >
                <input
                  id={seqAllId}
                  type="checkbox"
                  checked={batchOverride?.sequentialDownload === true}
                  onChange={(e) =>
                    onBatchOverrideChange({
                      ...batchOverride,
                      sequentialDownload: e.target.checked ? true : null,
                    })
                  }
                  className="h-4 w-4 rounded border-control-border accent-primary cursor-pointer"
                />
                Sequential
              </label>
              <label
                htmlFor={firstLastAllId}
                className="inline-flex min-h-6 items-center gap-1.5 text-xs text-foreground cursor-pointer select-none"
              >
                <input
                  id={firstLastAllId}
                  type="checkbox"
                  checked={batchOverride?.firstLastPiecePrio === true}
                  onChange={(e) =>
                    onBatchOverrideChange({
                      ...batchOverride,
                      firstLastPiecePrio: e.target.checked ? true : null,
                    })
                  }
                  className="h-4 w-4 rounded border-control-border accent-primary cursor-pointer"
                />
                First/Last pieces
              </label>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            {activeClient.supports_paused ? (
              <label
                htmlFor={pauseAllId}
                className="inline-flex min-h-6 items-center gap-2 text-xs text-foreground cursor-pointer select-none"
              >
                <input
                  id={pauseAllId}
                  type="checkbox"
                  checked={batchOverride?.paused === true}
                  onChange={(e) =>
                    onBatchOverrideChange({
                      ...batchOverride,
                      paused: e.target.checked ? true : null,
                    })
                  }
                  className="h-4 w-4 rounded border-control-border accent-primary cursor-pointer"
                />
                Start all paused for this send
              </label>
            ) : (
              <span />
            )}

            {hasAnyOverride && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onBatchOverrideChange(undefined)}
                className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3 w-3 mr-1" aria-hidden="true" />
                Reset to rules
              </Button>
            )}
          </div>
        </div>
      </PopoverDialog>
    </div>
  );
}
