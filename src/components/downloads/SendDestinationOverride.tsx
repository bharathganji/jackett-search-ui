import { useId, useMemo, useRef, useState } from "react";

import { RotateCcw, Route, SlidersHorizontal } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopoverDialog } from "@/components/ui/popover-dialog";
import { PopoverTriggerButton } from "@/components/ui/popover-trigger";
import { Select } from "@/components/ui/select";
import type { DownloadClientInfo } from "@/lib/api";
import {
  type ClientRoutingRules,
  type DownloadSendOverride,
  type GlobalDownloadDestinationPrefs,
  resolveItemDestination,
} from "@/lib/downloadRouting";
import type { JackettSearchResult } from "@/types/search";

import { SendLimitsFields } from "./SendLimitsFields";
import { TagChipsInput } from "./TagChipsInput";

export {
  BatchRoutingPreviewControl,
  type BatchRoutingPreviewControlProps,
} from "./BatchRoutingPreviewControl";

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
  const sequentialId = useId();
  const firstLastId = useId();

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
  const supportsPieceControls = activeClient.type !== "transmission";
  const hasTrackerHr = Boolean(
    (typeof result.MinimumRatio === "number" && result.MinimumRatio > 0) ||
    (typeof result.MinimumSeedTime === "number" && result.MinimumSeedTime > 0)
  );
  const summaryParts = [
    destination.category || "Default",
    destination.savePath,
    destination.paused ? "Paused" : null,
    destination.sequentialDownload ? "Sequential" : null,
    destination.firstLastPiecePrio ? "First/Last" : null,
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
        className="w-full justify-between h-8 px-2.5 rounded-lg text-[11px] font-medium border-control-border bg-background/80"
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
        placement="top"
        align="stretch"
        ariaLabel="One-time send destination override"
        className="max-h-[calc(100vh-2rem)] overflow-y-auto rounded-xl border border-border bg-background shadow-xl z-50 p-3.5 space-y-3"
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
            className="flex min-h-6 items-center justify-between gap-2 text-xs text-foreground cursor-pointer select-none"
          >
            <span>Start paused for this send</span>
            <input
              id={pausedId}
              type="checkbox"
              checked={destination.paused}
              onChange={(e) =>
                onOverrideChange({ ...override, paused: e.target.checked })
              }
              className="h-4 w-4 rounded border-control-border accent-primary cursor-pointer"
            />
          </label>
        )}

        {supportsPieceControls && (
          <div className="space-y-1 border-t border-border/60 pt-2">
            <label
              htmlFor={sequentialId}
              className="flex min-h-6 items-center justify-between gap-2 text-xs text-foreground cursor-pointer select-none"
            >
              <span>Sequential download</span>
              <input
                id={sequentialId}
                type="checkbox"
                checked={destination.sequentialDownload}
                onChange={(e) =>
                  onOverrideChange({
                    ...override,
                    sequentialDownload: e.target.checked ? true : undefined,
                  })
                }
                className="h-4 w-4 rounded border-control-border accent-primary cursor-pointer"
              />
            </label>
            <label
              htmlFor={firstLastId}
              className="flex min-h-6 items-center justify-between gap-2 text-xs text-foreground cursor-pointer select-none"
            >
              <span>First &amp; last piece priority</span>
              <input
                id={firstLastId}
                type="checkbox"
                checked={destination.firstLastPiecePrio}
                onChange={(e) =>
                  onOverrideChange({
                    ...override,
                    firstLastPiecePrio: e.target.checked ? true : undefined,
                  })
                }
                className="h-4 w-4 rounded border-control-border accent-primary cursor-pointer"
              />
            </label>
          </div>
        )}

        <SendLimitsFields
          override={override}
          hasTrackerHr={hasTrackerHr}
          onPatchOverride={(patch) =>
            onOverrideChange({ ...override, ...patch })
          }
        />
      </PopoverDialog>
    </div>
  );
}
