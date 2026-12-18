import { useId } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface SaveSearchFormProps {
  saveSearchName: string;
  onChangeName: (value: string) => void;
  saveSearchCollection?: string | undefined;
  onChangeCollection?: ((value: string) => void) | undefined;
  saveSearchTags?: string | undefined;
  onChangeTags?: ((value: string) => void) | undefined;
  existingCollections?: string[] | undefined;
  onSubmit: () => void;
  onCancel: () => void;
}

export function SaveSearchForm({
  saveSearchName,
  onChangeName,
  saveSearchCollection = "",
  onChangeCollection,
  saveSearchTags = "",
  onChangeTags,
  existingCollections = [],
  onSubmit,
  onCancel,
}: SaveSearchFormProps) {
  const collectionListId = useId();

  return (
    <form
      className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!saveSearchName.trim()) return;
        onSubmit();
      }}
    >
      <Input
        type="text"
        value={saveSearchName}
        onChange={(e) => onChangeName(e.target.value)}
        placeholder="Name this search recipe..."
        aria-label="Saved search name"
        className="h-8 flex-1 min-w-[160px] text-xs bg-background"
        autoFocus
      />
      {onChangeCollection && (
        <>
          <Input
            type="text"
            value={saveSearchCollection}
            onChange={(e) => onChangeCollection(e.target.value)}
            list={existingCollections.length > 0 ? collectionListId : undefined}
            placeholder="Collection (optional)"
            aria-label="Saved search collection"
            className="h-8 w-36 sm:w-40 text-xs bg-background"
          />
          {existingCollections.length > 0 && (
            <datalist id={collectionListId}>
              {existingCollections.map((col) => (
                <option key={col} value={col} />
              ))}
            </datalist>
          )}
        </>
      )}
      {onChangeTags && (
        <Input
          type="text"
          value={saveSearchTags}
          onChange={(e) => onChangeTags(e.target.value)}
          placeholder="Tags (comma-separated)"
          aria-label="Saved search tags"
          className="h-8 w-40 sm:w-48 text-xs bg-background"
        />
      )}
      <Button
        type="submit"
        size="sm"
        disabled={!saveSearchName.trim()}
        className="h-8 px-3 text-xs font-semibold rounded-full"
      >
        Save recipe
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-8 px-2.5 text-xs rounded-full"
        onClick={onCancel}
      >
        Cancel
      </Button>
    </form>
  );
}
