import { memo, useId, useRef, useState } from "react";

import {
  AlertCircle,
  Check,
  CheckCircle2,
  Globe,
  Loader2,
  Play,
  RefreshCw,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatusDisclosurePopover } from "@/components/ui/status-disclosure-popover";
import type { IndexerHealthOverride } from "@/hooks/useIndexers";
import { getIndexerCapabilityBadges } from "@/lib/indexerCapabilities";
import { getSafeUrl } from "@/lib/utils";
import type { Indexer } from "@/types/indexer";

import { getIndexerHealthBadge } from "./indexerUtils";

export interface InlineTestState {
  status: "testing" | "ok" | "error";
  latencyMs?: number;
  error?: string | null;
}

export interface IndexerCardProps {
  indexer: Indexer;
  isSelected: boolean;
  groups: readonly string[];
  healthOverride?: IndexerHealthOverride | undefined;
  testState?: InlineTestState | undefined;
  testDisabled?: boolean | undefined;
  onToggleIndexer: (indexerId: string) => void;
  onTestIndexer: (indexer: Indexer) => void;
}

export const IndexerCard = memo(function IndexerCard({
  indexer,
  isSelected,
  groups,
  healthOverride,
  testState,
  testDisabled = false,
  onToggleIndexer,
  onTestIndexer,
}: IndexerCardProps) {
  const fullCategoryTitle = groups.join(", ");
  const displayName = indexer.name?.trim() || indexer.id;
  const trackerType = indexer.type?.trim();
  const language = indexer.language?.trim();
  const description = indexer.description?.trim();
  const tags = (indexer.tags ?? []).filter((t) => t.trim().length > 0);
  const { badges: capabilityBadges, fullTooltip: capabilityTooltip } =
    getIndexerCapabilityBadges(indexer);
  const healthBadge = getIndexerHealthBadge(indexer, healthOverride);
  const isTesting = testState?.status === "testing";
  const hasError = testState?.status === "error" && Boolean(testState.error);
  const [errorPopoverOpen, setErrorPopoverOpen] = useState(false);
  const errorTriggerRef = useRef<HTMLButtonElement | null>(null);
  const errorPopoverId = useId();
  const isErrorPopoverOpen = hasError && errorPopoverOpen;

  return (
    <div
      title={description || undefined}
      className={`flex flex-col gap-1.5 p-3 min-h-[44px] rounded-xl border transition-all duration-300 ${
        isSelected
          ? "bg-primary/15 border-control-border-primary shadow-sm"
          : "bg-secondary/30 border-control-border hover:border-control-border-primary hover:bg-primary/5"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <label className="relative flex items-center gap-3 flex-1 min-w-0 min-h-[44px] cursor-pointer rounded-lg focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2">
          <input
            type="checkbox"
            className="sr-only"
            checked={isSelected}
            onChange={() => onToggleIndexer(indexer.id)}
          />
          <span
            aria-hidden="true"
            className={`w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${
              isSelected
                ? "bg-primary border-primary"
                : "border-muted-foreground/80"
            }`}
          >
            {isSelected && (
              <Check
                className="h-3 w-3 text-primary-foreground stroke-[3px]"
                aria-hidden="true"
              />
            )}
          </span>
          <span
            className={`text-sm font-semibold truncate ${isSelected ? "text-primary" : "text-foreground/80"}`}
            title={
              description ? `${displayName} — ${description}` : displayName
            }
          >
            {displayName}
          </span>
        </label>
        <a
          href={getSafeUrl(indexer.site_link)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Visit ${displayName} website`}
          className="text-muted-foreground hover:text-primary hover:bg-primary/10 p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full transition-all focus-visible:ring-2 focus-visible:ring-primary shrink-0"
        >
          <Globe className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>

      {(trackerType || language || healthBadge) && (
        <div className="flex flex-wrap items-center gap-1.5 pl-8">
          {trackerType && (
            <Badge
              variant="outline"
              className="px-1.5 py-0 text-[10px] font-semibold leading-4 rounded-md capitalize"
            >
              {trackerType}
            </Badge>
          )}
          {language && (
            <Badge
              variant="secondary"
              className="px-1.5 py-0 text-[10px] font-mono font-medium leading-4 rounded-md"
            >
              {language}
            </Badge>
          )}
          {healthBadge && (
            <Badge
              variant={healthBadge.variant}
              title={healthBadge.title}
              className="px-1.5 py-0 text-[10px] font-semibold leading-4 rounded-md"
            >
              {healthBadge.label}
            </Badge>
          )}
        </div>
      )}

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1 pl-8">
          {tags.slice(0, 4).map((tag) => (
            <Badge
              key={tag}
              variant="outline"
              className="px-1.5 py-0 text-[10px] font-medium leading-4 rounded-full text-muted-foreground"
            >
              {tag}
            </Badge>
          ))}
        </div>
      )}

      {capabilityBadges.length > 0 && (
        <div
          className="flex flex-wrap gap-1 pl-8"
          title={capabilityTooltip || undefined}
        >
          {capabilityBadges.slice(0, 4).map((cap) => (
            <Badge
              key={cap.key}
              variant="outline"
              className="px-1.5 py-0 text-[10px] font-semibold leading-4 rounded-md border-control-border-primary/40 bg-primary/5 text-primary"
            >
              {cap.label}
            </Badge>
          ))}
          {capabilityBadges.length > 4 && (
            <Badge
              variant="outline"
              className="px-1.5 py-0 text-[10px] font-medium leading-4 rounded-md text-muted-foreground"
            >
              +{capabilityBadges.length - 4}
            </Badge>
          )}
        </div>
      )}

      {groups.length > 0 && (
        <div className="flex flex-wrap gap-1 pl-8" title={fullCategoryTitle}>
          {groups.slice(0, 3).map((group) => (
            <Badge
              key={group}
              variant="secondary"
              className="px-1.5 py-0 text-[10px] font-medium leading-4 rounded-md"
            >
              {group}
            </Badge>
          ))}
          {groups.length > 3 && (
            <Badge
              variant="outline"
              className="px-1.5 py-0 text-[10px] font-medium leading-4 rounded-md text-muted-foreground"
            >
              +{groups.length - 3}
            </Badge>
          )}
        </div>
      )}

      <div className="mt-1 pt-1.5 border-t border-border/30 flex items-center justify-between gap-2 pl-8">
        <Button
          type="button"
          variant="outline"
          size="sm"
          pending={isTesting}
          ariaDisabled={testDisabled}
          onClick={() => onTestIndexer(indexer)}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-full border-control-border bg-background/80 hover:border-control-border-primary hover:bg-primary/5 text-xs font-semibold text-foreground transition-colors focus-visible:ring-2 focus-visible:ring-primary"
        >
          {isTesting ? (
            <>
              <Loader2
                className="h-3.5 w-3.5 animate-spin text-primary"
                aria-hidden="true"
              />
              <span>Testing...</span>{" "}
              <span className="sr-only">{displayName} indexer</span>
            </>
          ) : testState?.status === "ok" ? (
            <>
              <CheckCircle2
                className="h-3.5 w-3.5 text-badge-success"
                aria-hidden="true"
              />
              <span className="font-mono">
                Passed · {testState.latencyMs ?? 0} ms
              </span>{" "}
              <span className="sr-only">for {displayName} indexer, retest</span>
            </>
          ) : (
            <>
              <Play className="h-3 w-3" aria-hidden="true" />
              <span>Test</span>{" "}
              <span className="sr-only">{displayName} indexer</span>
            </>
          )}
        </Button>
        {hasError && testState?.error && (
          <>
            <Button
              ref={errorTriggerRef}
              type="button"
              variant="outline"
              size="sm"
              aria-expanded={isErrorPopoverOpen}
              aria-controls={isErrorPopoverOpen ? errorPopoverId : undefined}
              aria-label={`View test error for ${displayName}: ${testState.error}`}
              onClick={() => setErrorPopoverOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 min-h-[44px] max-w-[160px] px-2.5 py-1.5 rounded-full border-control-border-destructive bg-badge-destructive-soft text-badge-destructive-soft-foreground hover:bg-destructive/15 text-[11px] font-semibold focus-visible:ring-2 focus-visible:ring-primary"
            >
              <AlertCircle
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{testState.error}</span>
            </Button>
            <StatusDisclosurePopover
              open={isErrorPopoverOpen}
              onClose={() => setErrorPopoverOpen(false)}
              triggerRef={errorTriggerRef}
              id={errorPopoverId}
              title={`${displayName} test failed`}
              description={testState.error}
              tone="destructive"
              action={
                !isTesting && !testDisabled
                  ? {
                      label: "Retest",
                      icon: (
                        <RefreshCw className="h-3 w-3" aria-hidden="true" />
                      ),
                      onClick: () => {
                        setErrorPopoverOpen(false);
                        onTestIndexer(indexer);
                      },
                    }
                  : undefined
              }
            />
          </>
        )}
      </div>
    </div>
  );
});
