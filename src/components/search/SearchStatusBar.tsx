import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  RotateCcw,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { IndexerStatusSummary } from "@/lib/indexerStatusSummary";

interface SearchStatusBarProps {
  statusSummary: IndexerStatusSummary;
  loading: boolean;
  browseLabel?: string | undefined;
  onRetryFailed: (indexerIds: string[]) => void;
  onClearSearch: () => void;
}

export function SearchStatusBar({
  statusSummary,
  loading,
  browseLabel,
  onRetryFailed,
  onClearSearch,
}: SearchStatusBarProps) {
  return (
    <div className="w-full rounded-xl border border-border/60 bg-secondary/20 px-4 py-3 text-xs space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center gap-3"
        >
          {loading ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-primary">
              <Loader2
                className="h-3.5 w-3.5 animate-spin"
                aria-hidden="true"
              />
              {statusSummary.pending > 0
                ? browseLabel
                  ? `Browsing ${browseLabel}: ${statusSummary.pending} in progress`
                  : `Searching: ${statusSummary.pending} in progress`
                : browseLabel
                  ? `Browsing ${browseLabel}...`
                  : "Searching..."}
            </span>
          ) : statusSummary.cancelled > 0 ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-muted-foreground">
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              {browseLabel ? "Browse cancelled" : "Search cancelled"}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-semibold text-foreground/90">
              <CheckCircle2
                className="h-3.5 w-3.5 text-badge-success"
                aria-hidden="true"
              />
              {browseLabel ? browseLabel : "Search finished"}
            </span>
          )}
          <span className="text-muted-foreground">
            Completed: {statusSummary.succeeded}/{statusSummary.total}
          </span>
          {statusSummary.empty > 0 && (
            <span className="text-muted-foreground">
              Zero matches: {statusSummary.empty}
            </span>
          )}
          {statusSummary.cancelled > 0 && (
            <span className="text-muted-foreground">
              Cancelled: {statusSummary.cancelled}
            </span>
          )}
          {statusSummary.failed.length > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-destructive">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              Failed: {statusSummary.failed.length}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {statusSummary.failed.length > 0 && !loading && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2.5 text-xs border-control-border-destructive text-destructive hover:bg-destructive/10"
              onClick={() =>
                onRetryFailed(statusSummary.failed.map((f) => f.indexerId))
              }
            >
              <RefreshCw className="h-3 w-3 mr-1.5" aria-hidden="true" />
              Retry failed
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={onClearSearch}
          >
            <RotateCcw className="h-3 w-3 mr-1.5" aria-hidden="true" />
            New search
          </Button>
        </div>
      </div>

      {statusSummary.failed.length > 0 && (
        <ul className="space-y-1 border-t border-border/40 pt-2 text-destructive">
          {statusSummary.failed.map(({ indexerId, error: errMsg }) => (
            <li key={indexerId} className="truncate">
              <span className="font-semibold">{indexerId}:</span>{" "}
              <span className="text-muted-foreground">
                {errMsg || "Failed to respond"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
