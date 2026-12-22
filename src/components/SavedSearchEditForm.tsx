import { useState } from "react";

import { Check, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  SavedSearchRecipe,
  UpdateSavedSearchPatch,
} from "@/hooks/useSavedSearches";
import type { UrlSearchState } from "@/hooks/useUrlSearchState";

const parseCommaTags = (raw: string): string[] =>
  raw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

export interface SavedSearchEditFormProps {
  recipe: SavedSearchRecipe;
  collectionListId?: string | undefined;
  canUpdateCurrentFilters: boolean;
  onGetCurrentSearchState?: (() => UrlSearchState) | undefined;
  onSave: (patch: UpdateSavedSearchPatch) => void;
  onCancel: () => void;
}

export function SavedSearchEditForm({
  recipe,
  collectionListId,
  canUpdateCurrentFilters,
  onGetCurrentSearchState,
  onSave,
  onCancel,
}: SavedSearchEditFormProps) {
  const [editName, setEditName] = useState(recipe.name);
  const [editCollection, setEditCollection] = useState(recipe.collection ?? "");
  const [editTags, setEditTags] = useState((recipe.tags ?? []).join(", "));
  const [updateWithCurrentFilters, setUpdateWithCurrentFilters] =
    useState(false);

  return (
    <li className="px-3 py-2.5 bg-primary/5 space-y-2">
      <form
        className="space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          const trimmedName = editName.trim();
          if (!trimmedName) return;
          const patch: UpdateSavedSearchPatch = {
            name: trimmedName,
            collection: editCollection.trim(),
            tags: parseCommaTags(editTags),
            ...(updateWithCurrentFilters &&
            canUpdateCurrentFilters &&
            onGetCurrentSearchState
              ? { state: onGetCurrentSearchState() }
              : {}),
          };
          onSave(patch);
        }}
      >
        <Input
          size="sm"
          value={editName}
          onChange={(e) => setEditName(e.target.value)}
          placeholder="Recipe name"
          aria-label="Edit saved search name"
          autoFocus
          className="h-7 text-xs bg-background"
        />
        <div className="grid grid-cols-2 gap-1.5">
          <Input
            size="sm"
            value={editCollection}
            onChange={(e) => setEditCollection(e.target.value)}
            list={collectionListId}
            placeholder="Collection"
            aria-label="Edit saved search collection"
            className="h-7 text-xs bg-background"
          />
          <Input
            size="sm"
            value={editTags}
            onChange={(e) => setEditTags(e.target.value)}
            placeholder="Tags (comma)"
            aria-label="Edit saved search tags"
            className="h-7 text-xs bg-background"
          />
        </div>
        {canUpdateCurrentFilters && onGetCurrentSearchState && (
          <label className="flex items-center gap-1.5 text-[11px] text-foreground/90 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={updateWithCurrentFilters}
              onChange={(e) => setUpdateWithCurrentFilters(e.target.checked)}
              className="rounded border-border text-primary focus:ring-primary"
            />
            <span>Update with current filters</span>
          </label>
        )}
        <div className="flex items-center justify-end gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onCancel}
            className="h-6 px-2 text-[11px] gap-1"
          >
            <X className="h-3 w-3" aria-hidden="true" />
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={!editName.trim()}
            className="h-6 px-2.5 text-[11px] gap-1"
          >
            <Check className="h-3 w-3" aria-hidden="true" />
            Save
          </Button>
        </div>
      </form>
    </li>
  );
}
