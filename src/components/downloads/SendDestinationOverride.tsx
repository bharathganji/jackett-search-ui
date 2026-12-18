import { useId, useMemo, useRef, useState } from "react";

import { ChevronUp, RotateCcw, Route, SlidersHorizontal } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopoverDialog } from "@/components/ui/popover-dialog";
import { PopoverTriggerButton } from "@/components/ui/popover-trigger";
import { Select } from "@/components/ui/select";
import { type DownloadClientInfo, MAX_DOWNLOAD_SEND_ITEMS } from "@/lib/api";
import {
  type BatchSendOverride,
  type ClientRoutingRules,
  type DownloadSendOverride,
  type GlobalDownloadDestinationPrefs,
  resolveItemDestination,
  summarizeBatchRoutes,
} from "@/lib/downloadRouting";
import type { JackettSearchResult } from "@/types/search";

import { TagChipsInput } from "./TagChipsInput";

function CategoryInput(props: {
  id?: string | undefined;
  ariaLabel?: string | undefined;
  categories: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  if (props.categories.length > 0) {
    return (
      <Select
        id={props.id}
        aria-label={props.ariaLabel}
        size="sm"
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        className="w-full"
      >
        <option value="">Default</option>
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
      aria-label={props.ariaLabel}
      size="sm"
      type="text"
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
      placeholder="Category"
    />
  );
}

export interface SingleSendDestinationControlProps {
  result: JackettSearchResult;
  activeClient: DownloadClientInfo;
  prefs: GlobalDownloadDestinationPrefs;
  routingRules?: ClientRoutingRules | undefined;
  override: DownloadSendOverride | undefined;
  onOverrideChange: (override: DownloadSendOverride | undefined) => void;
}

export function SingleSendDestinationControl({
  result,
  activeClient,
  prefs,
  routingRules,
  override,
  onOverrideChange,
}: SingleSendDestinationControlProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();
  const categoryId = useId();
  const savePathId = useId();
  const pausedId = useId();

  const destination = useMemo(
    () =>
      resolveItemDestination({
        result,
        client: activeClient,
        prefs,
        routingRules,
        override,
      }),
    [activeClient, override, prefs, result, routingRules]
  );

  const hasOverride = destination.source === "override";
  const summaryParts = [
    destination.category || "Default",
    destination.savePath,
    destination.paused ? "Paused" : null,
  ].filter(Boolean);

  return (
    <div className="relative flex items-center justify-between gap-2 text-[11px]">
      <PopoverTriggerButton
        ref={triggerRef}
        open={open}
        controlsId={popoverId}
        variant="outline"
        size="sm"
        onClick={() => setOpen((v) => !v)}
        className="w-full justify-between h-8 px-2.5 rounded-lg text-[11px] font-medium border-border/70 bg-background/80"
      >
        <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
          <Route
            className="h-3.5 w-3.5 text-primary shrink-0"
            aria-hidden="true"
          />
          <span className="truncate font-mono">{summaryParts.join(" · ")}</span>
        </span>
        <span className="inline-flex items-center gap-1 shrink-0 text-muted-foreground">
          {hasOverride && (
            <Badge as="span" variant="info" className="text-[10px] px-1.5 py-0">
              Override
            </Badge>
          )}
          <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
        </span>
      </PopoverTriggerButton>

      <PopoverDialog
        open={open}
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
        id={popoverId}
        ariaLabel="One-time send destination override"
        className="absolute left-0 right-0 bottom-full mb-2 rounded-xl border border-border bg-background shadow-xl z-50 p-3.5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border/60 pb-2">
          <div>
            <p className="text-xs font-bold text-foreground">
              Send Destination Override
            </p>
            <p className="text-[11px] text-muted-foreground">
              Applies only to this send ({destination.parentGroupLabel})
            </p>
          </div>
          {hasOverride && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOverrideChange(undefined)}
              className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
            >
              <RotateCcw className="h-3 w-3 mr-1" aria-hidden="true" />
              Reset
            </Button>
          )}
        </div>

        {activeClient.supports_categories && (
          <div className="space-y-1">
            <label
              htmlFor={categoryId}
              className="block text-[11px] font-semibold text-muted-foreground"
            >
              Category
            </label>
            <CategoryInput
              id={categoryId}
              categories={activeClient.categories}
              value={override?.category ?? destination.category ?? ""}
              onChange={(category) =>
                onOverrideChange({ ...override, category })
              }
            />
          </div>
        )}

        {activeClient.supports_save_path && (
          <div className="space-y-1">
            <label
              htmlFor={savePathId}
              className="block text-[11px] font-semibold text-muted-foreground"
            >
              Save Path
            </label>
            <Input
              id={savePathId}
              size="sm"
              type="text"
              value={override?.savePath ?? destination.savePath ?? ""}
              onChange={(e) =>
                onOverrideChange({ ...override, savePath: e.target.value })
              }
              placeholder={activeClient.default_save_path || "/downloads"}
              className="font-mono text-[11px]"
            />
          </div>
        )}

        {activeClient.supports_tags && (
          <TagChipsInput
            label={activeClient.type === "transmission" ? "Labels" : "Tags"}
            tags={override?.tags ?? destination.tags}
            availableTags={activeClient.available_tags ?? []}
            onChange={(nextTags) =>
              onOverrideChange({ ...override, tags: nextTags })
            }
          />
        )}

        {activeClient.supports_paused && (
          <label
            htmlFor={pausedId}
            className="flex items-center justify-between gap-2 text-xs text-foreground cursor-pointer select-none"
          >
            <span>Start paused for this send</span>
            <input
              id={pausedId}
              type="checkbox"
              checked={destination.paused}
              onChange={(e) =>
                onOverrideChange({ ...override, paused: e.target.checked })
              }
              className="h-4 w-4 rounded border-input accent-primary cursor-pointer"
            />
          </label>
        )}
      </PopoverDialog>
    </div>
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
}

export function BatchRoutingPreviewControl({
  results,
  activeClient,
  prefs,
  routingRules,
  batchOverride,
  onBatchOverrideChange,
  align = "left",
}: BatchRoutingPreviewControlProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();
  const pauseAllId = useId();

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
        <ChevronUp
          className={`h-3.5 w-3.5 text-muted-foreground shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </PopoverTriggerButton>

      <PopoverDialog
        open={open}
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
        id={popoverId}
        ariaLabel="Batch routing preview"
        className={`absolute ${
          align === "right" ? "right-0" : "left-0"
        } bottom-full mb-2 w-[26rem] max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-background shadow-2xl z-50 p-4 space-y-3`}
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

        <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
          {summaries.map((group) => {
            const groupOv = batchOverride?.groupOverrides?.[group.groupKey];
            const categoryValue =
              groupOv?.category ?? group.destination.category ?? "";
            const savePathValue =
              groupOv?.savePath ?? group.destination.savePath ?? "";

            return (
              <div
                key={group.groupKey}
                className="rounded-lg border border-border/70 bg-secondary/15 p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    {group.label}{" "}
                    <span className="text-muted-foreground font-mono">
                      ({group.count})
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
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {activeClient.supports_categories && (
                    <CategoryInput
                      ariaLabel={`${group.label} batch category`}
                      categories={activeClient.categories}
                      value={categoryValue}
                      onChange={(category) =>
                        updateGroupOverride(group.groupKey, { category })
                      }
                    />
                  )}

                  {activeClient.supports_save_path && (
                    <Input
                      size="sm"
                      type="text"
                      aria-label={`${group.label} batch save path`}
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
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2.5">
          {activeClient.supports_paused ? (
            <label
              htmlFor={pauseAllId}
              className="inline-flex items-center gap-2 text-xs text-foreground cursor-pointer select-none"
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
                className="h-4 w-4 rounded border-input accent-primary cursor-pointer"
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
      </PopoverDialog>
    </div>
  );
}
