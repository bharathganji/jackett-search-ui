import {
  AlertTriangle,
  Folder,
  Pencil,
  Play,
  RefreshCw,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import { formatWatchlistAge } from "@/lib/watchlistBatchRunner";

interface SavedSearchRecipeRowProps {
  recipe: SavedSearchRecipe;
  subtitle: string;
  errorText?: string | undefined;
  canRetry: boolean;
  runnerRunning: boolean;
  canEdit: boolean;
  editBtnRef: (el: HTMLButtonElement | null) => void;
  deleteBtnRef: (el: HTMLButtonElement | null) => void;
  onApply: () => void;
  onRetry: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function SavedSearchRecipeRow({
  recipe,
  subtitle,
  errorText,
  canRetry,
  runnerRunning,
  canEdit,
  editBtnRef,
  deleteBtnRef,
  onApply,
  onRetry,
  onEdit,
  onDelete,
}: SavedSearchRecipeRowProps) {
  const hasError = recipe.lastCheckStatus === "error" || Boolean(errorText);

  return (
    <li className="flex items-center justify-between gap-1.5 px-3 py-2 hover:bg-muted/50 transition-colors">
      <button
        type="button"
        onClick={onApply}
        className="flex-1 min-w-0 text-left flex items-center gap-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Play
          className="h-3.5 w-3.5 text-primary shrink-0"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="text-xs font-semibold text-foreground truncate">
              {recipe.name}
            </p>
            {recipe.collection && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-primary/10 text-primary px-1.5 py-0.2 text-[10px] font-semibold shrink-0">
                <Folder className="h-2.5 w-2.5" aria-hidden="true" />
                {recipe.collection}
              </span>
            )}
            {(recipe.lastUnseenCount ?? 0) > 0 && (
              <span className="inline-flex items-center rounded-full bg-badge-success-soft text-badge-success-soft-foreground border border-badge-success-soft-border px-1.5 py-0 text-[10px] font-bold font-mono tabular-nums shrink-0">
                {recipe.lastUnseenCount} new
              </span>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground truncate">
            {subtitle} ·{" "}
            <span className="text-[10px] opacity-85">
              {formatWatchlistAge(recipe.lastRunAt)}
            </span>
          </p>
          {hasError && (
            <p className="flex items-center gap-1 text-[10px] text-destructive mt-0.5">
              <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {errorText ?? "Last check failed"}
              </span>
            </p>
          )}
          {recipe.tags && recipe.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1 mt-0.5">
              {recipe.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded bg-secondary px-1.5 py-0 text-[10px] font-medium text-muted-foreground"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </button>
      <div className="flex items-center gap-0.5 shrink-0">
        {canRetry && hasError && (
          <Button
            type="button"
            variant="ghost"
            size="minIcon"
            disabled={runnerRunning}
            aria-label={`Retry check for ${recipe.name}`}
            title="Retry watchlist check"
            onClick={onRetry}
            className="text-destructive hover:bg-destructive/10 shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        )}
        {canEdit && (
          <Button
            ref={editBtnRef}
            type="button"
            variant="ghost"
            size="minIcon"
            aria-label={`Edit saved search ${recipe.name}`}
            onClick={onEdit}
            className="text-muted-foreground hover:text-primary hover:bg-primary/10 shrink-0"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        )}
        <Button
          ref={deleteBtnRef}
          type="button"
          variant="ghost"
          size="minIcon"
          aria-label={`Delete saved search ${recipe.name}`}
          onClick={onDelete}
          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}
