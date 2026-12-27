import { memo, useCallback } from "react";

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
import { formatWatchlistAge } from "@/lib/formatWatchlistAge";

// eslint-disable-next-line react-refresh/only-export-components
export function getSavedSearchSubtitle(recipe: SavedSearchRecipe): string {
  return (
    recipe.state.q ||
    recipe.state.structured?.imdbId ||
    (recipe.state.structured?.tmdbId
      ? `TMDb #${recipe.state.structured.tmdbId}`
      : recipe.state.structured?.tvdbId
        ? `TVDB #${recipe.state.structured.tvdbId}`
        : recipe.state.mode === "browse"
          ? "Browse Latest"
          : "Structured query")
  );
}

interface SavedSearchRecipeRowProps {
  recipe: SavedSearchRecipe;
  index?: number | undefined;
  subtitle: string;
  errorText?: string | undefined;
  canRetry: boolean;
  runnerRunning: boolean;
  canEdit: boolean;
  editBtnRef?: ((el: HTMLButtonElement | null) => void) | undefined;
  deleteBtnRef?: ((el: HTMLButtonElement | null) => void) | undefined;
  onRegisterEditBtn?:
    ((index: number, el: HTMLButtonElement | null) => void) | undefined;
  onRegisterDeleteBtn?:
    ((index: number, el: HTMLButtonElement | null) => void) | undefined;
  onApply: (recipe: SavedSearchRecipe) => void;
  onRetry: (recipe: SavedSearchRecipe) => void;
  onEdit: (recipe: SavedSearchRecipe) => void;
  onDelete: (id: string, index: number) => void;
}

export const SavedSearchRecipeRow = memo(function SavedSearchRecipeRow({
  recipe,
  index = 0,
  subtitle,
  errorText,
  canRetry,
  runnerRunning,
  canEdit,
  editBtnRef,
  deleteBtnRef,
  onRegisterEditBtn,
  onRegisterDeleteBtn,
  onApply,
  onRetry,
  onEdit,
  onDelete,
}: SavedSearchRecipeRowProps) {
  const hasError = recipe.lastCheckStatus === "error" || Boolean(errorText);

  const handleEditRef = useCallback(
    (el: HTMLButtonElement | null) => {
      editBtnRef?.(el);
      onRegisterEditBtn?.(index, el);
    },
    [editBtnRef, index, onRegisterEditBtn]
  );

  const handleDeleteRef = useCallback(
    (el: HTMLButtonElement | null) => {
      deleteBtnRef?.(el);
      onRegisterDeleteBtn?.(index, el);
    },
    [deleteBtnRef, index, onRegisterDeleteBtn]
  );

  return (
    <li className="flex items-center justify-between gap-1.5 px-3 py-2 hover:bg-muted/50 transition-colors">
      <button
        type="button"
        onClick={() => onApply(recipe)}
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
              <span className="inline-flex items-center gap-0.5 rounded-full border border-badge-primary-soft-border bg-badge-primary-soft text-badge-primary-soft-foreground px-1.5 py-0.2 text-[10px] font-semibold shrink-0">
                <Folder className="h-2.5 w-2.5" aria-hidden="true" />
                {recipe.collection}
              </span>
            )}
            {(recipe.lastUnseenCount ?? 0) > 0 && (
              <span className="inline-flex items-center rounded-full bg-badge-success-soft text-badge-success-soft-foreground border border-badge-success-soft-border px-1.5 py-0 text-[10px] font-bold font-mono tabular-nums shrink-0">
                {recipe.lastUnseenCount} new
              </span>
            )}
            {recipe.autoCheck === false && (
              <span
                title="Excluded from scheduled auto-checks"
                className="inline-flex items-center rounded-full border border-control-border bg-secondary/70 px-1.5 py-0 text-[10px] font-medium text-muted-foreground shrink-0"
              >
                Auto off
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
                {errorText ?? recipe.lastCheckError ?? "Last check failed"}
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
            pending={runnerRunning}
            aria-label={`Retry check for ${recipe.name}`}
            title="Retry watchlist check"
            onClick={() => onRetry(recipe)}
            className="text-destructive hover:bg-destructive/10 shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        )}
        {canEdit && (
          <Button
            ref={handleEditRef}
            type="button"
            variant="ghost"
            size="minIcon"
            aria-label={`Edit saved search ${recipe.name}`}
            onClick={() => onEdit(recipe)}
            className="text-muted-foreground hover:text-primary hover:bg-primary/10 shrink-0"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        )}
        <Button
          ref={handleDeleteRef}
          type="button"
          variant="ghost"
          size="minIcon"
          aria-label={`Delete saved search ${recipe.name}`}
          onClick={() => onDelete(recipe.id, index)}
          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
});
