import { useId } from "react";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";

interface SaveSearchFormProps {
  id?: string | undefined;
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
  id,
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
      id={id}
      className="flex flex-wrap items-end gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!saveSearchName.trim()) return;
        onSubmit();
      }}
    >
      <FormField
        label="Recipe name"
        density="compact"
        className="flex-1 min-w-[160px]"
      >
        {({ id: fieldId }) => (
          <Input
            id={fieldId}
            type="text"
            value={saveSearchName}
            onChange={(e) => onChangeName(e.target.value)}
            placeholder="Name this search recipe..."
            className="h-8 text-xs bg-background"
            autoFocus
          />
        )}
      </FormField>
      {onChangeCollection && (
        <>
          <FormField
            label="Collection"
            density="compact"
            className="w-36 sm:w-40"
          >
            {({ id: fieldId }) => (
              <Input
                id={fieldId}
                type="text"
                value={saveSearchCollection}
                onChange={(e) => onChangeCollection(e.target.value)}
                list={
                  existingCollections.length > 0 ? collectionListId : undefined
                }
                placeholder="Optional"
                className="h-8 text-xs bg-background"
              />
            )}
          </FormField>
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
        <FormField label="Tags" density="compact" className="w-40 sm:w-48">
          {({ id: fieldId }) => (
            <Input
              id={fieldId}
              type="text"
              value={saveSearchTags}
              onChange={(e) => onChangeTags(e.target.value)}
              placeholder="Comma-separated"
              className="h-8 text-xs bg-background"
            />
          )}
        </FormField>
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
