import { useState } from "react";

import { ArrowUpToLine, ListOrdered, SlidersHorizontal, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import type {
  DownloadClientInfo,
  DownloadTorrentActionType,
  DownloadTorrentMetadataRequest,
} from "@/lib/api";

export interface QueueOrganizePopoverProps {
  id: string;
  client?: DownloadClientInfo | undefined;
  hashes: string[];
  initialCategory?: string | null | undefined;
  initialTags?: string[] | undefined;
  initialSavePath?: string | null | undefined;
  disabled?: boolean | undefined;
  onUpdateMetadata: (
    payload: Omit<DownloadTorrentMetadataRequest, "client_id">
  ) => Promise<boolean>;
  onPriorityAction?:
    | ((
        action: Extract<
          DownloadTorrentActionType,
          "top_prio" | "toggle_sequential"
        >
      ) => Promise<boolean> | void)
    | undefined;
  onClose: () => void;
}

function parseTagInput(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    )
  );
}

export function QueueOrganizePopover({
  id,
  client,
  hashes,
  initialCategory = "",
  initialTags = [],
  initialSavePath = "",
  disabled = false,
  onUpdateMetadata,
  onPriorityAction,
  onClose,
}: QueueOrganizePopoverProps) {
  const [category, setCategory] = useState(initialCategory ?? "");
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [addTagsInput, setAddTagsInput] = useState("");
  const [removeTagsInput, setRemoveTagsInput] = useState("");
  const [savePath, setSavePath] = useState(initialSavePath ?? "");
  const [savePathTouched, setSavePathTouched] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useDismissibleLayer(true, onClose);

  const supportsCategories = client?.supports_categories ?? false;
  const supportsTags = client?.supports_tags ?? false;
  const supportsSavePath = client?.supports_save_path ?? true;
  const supportsSequential = client?.type !== "transmission";
  const isBusy = disabled || submitting;

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy || hashes.length === 0) return;

    const addTags = supportsTags ? parseTagInput(addTagsInput) : [];
    const removeTags = supportsTags ? parseTagInput(removeTagsInput) : [];

    const payload: Omit<DownloadTorrentMetadataRequest, "client_id"> = {
      hashes,
    };
    let hasChanges = false;

    if (supportsCategories && categoryTouched) {
      payload.category = category.trim();
      hasChanges = true;
    }
    if (supportsTags && addTags.length > 0) {
      payload.add_tags = addTags;
      hasChanges = true;
    }
    if (supportsTags && removeTags.length > 0) {
      payload.remove_tags = removeTags;
      hasChanges = true;
    }
    if (supportsSavePath && savePathTouched && savePath.trim()) {
      payload.save_path = savePath.trim();
      hasChanges = true;
    }

    if (!hasChanges) {
      onClose();
      return;
    }

    setSubmitting(true);
    try {
      const ok = await onUpdateMetadata(payload);
      if (ok) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const appendTag = (
    current: string,
    setter: (v: string) => void,
    tag: string
  ) => {
    const existing = parseTagInput(current);
    if (!existing.includes(tag)) {
      setter([...existing, tag].join(", "));
    }
  };

  return (
    <form
      id={id}
      onSubmit={(e) => void handleApply(e)}
      aria-label="Organize torrent settings"
      className="rounded-lg border border-border/70 bg-secondary/25 p-3 space-y-2.5 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-foreground text-[11px]">
          <SlidersHorizontal
            className="h-3.5 w-3.5 text-primary"
            aria-hidden="true"
          />
          Organize{" "}
          {hashes.length > 1 ? `(${hashes.length} torrents)` : "torrent"}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Close organize panel"
          onClick={onClose}
          className="h-6 w-6 rounded-full"
        >
          <X className="h-3 w-3" aria-hidden="true" />
        </Button>
      </div>

      {supportsCategories && (
        <div className="space-y-1">
          <label
            htmlFor={`${id}-category`}
            className="text-[11px] font-medium text-muted-foreground"
          >
            Category
          </label>
          {client && client.categories.length > 0 ? (
            <select
              id={`${id}-category`}
              value={category}
              disabled={isBusy}
              onChange={(e) => {
                setCategory(e.target.value);
                setCategoryTouched(true);
              }}
              className="w-full h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">Uncategorized</option>
              {client.categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          ) : (
            <Input
              id={`${id}-category`}
              type="text"
              value={category}
              disabled={isBusy}
              placeholder="e.g. movies"
              onChange={(e) => {
                setCategory(e.target.value);
                setCategoryTouched(true);
              }}
              className="h-8 text-xs"
            />
          )}
        </div>
      )}

      {supportsTags && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="space-y-1">
            <label
              htmlFor={`${id}-add-tags`}
              className="text-[11px] font-medium text-muted-foreground"
            >
              Add tags
            </label>
            <Input
              id={`${id}-add-tags`}
              type="text"
              value={addTagsInput}
              disabled={isBusy}
              placeholder="comma, separated"
              onChange={(e) => setAddTagsInput(e.target.value)}
              className="h-8 text-xs"
            />
            {client && client.available_tags.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {client.available_tags.slice(0, 6).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      appendTag(addTagsInput, setAddTagsInput, tag)
                    }
                    className="inline-flex items-center justify-center min-h-6 min-w-6 rounded bg-secondary px-1.5 py-0.5 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                  >
                    +{tag}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <label
              htmlFor={`${id}-remove-tags`}
              className="text-[11px] font-medium text-muted-foreground"
            >
              Remove tags
            </label>
            <Input
              id={`${id}-remove-tags`}
              type="text"
              value={removeTagsInput}
              disabled={isBusy}
              placeholder="comma, separated"
              onChange={(e) => setRemoveTagsInput(e.target.value)}
              className="h-8 text-xs"
            />
            {initialTags.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {initialTags.slice(0, 6).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      appendTag(removeTagsInput, setRemoveTagsInput, tag)
                    }
                    className="inline-flex items-center justify-center min-h-6 min-w-6 rounded border border-badge-destructive-soft-border bg-badge-destructive-soft px-1.5 py-0.5 text-[10px] font-medium text-badge-destructive-soft-foreground hover:brightness-95 dark:hover:brightness-110 transition-colors"
                  >
                    -{tag}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {supportsSavePath && (
        <div className="space-y-1">
          <label
            htmlFor={`${id}-save-path`}
            className="text-[11px] font-medium text-muted-foreground"
          >
            Move location (save path)
          </label>
          <Input
            id={`${id}-save-path`}
            type="text"
            value={savePath}
            disabled={isBusy}
            placeholder={client?.default_save_path ?? "/downloads/movies"}
            onChange={(e) => {
              setSavePath(e.target.value);
              setSavePathTouched(true);
            }}
            className="h-8 text-xs font-mono"
          />
        </div>
      )}

      {onPriorityAction && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/50">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            onClick={() => void onPriorityAction("top_prio")}
            className="h-7 px-2 text-[11px]"
          >
            <ArrowUpToLine className="h-3 w-3 mr-1" aria-hidden="true" />
            Move to top
          </Button>
          {supportsSequential && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => void onPriorityAction("toggle_sequential")}
              className="h-7 px-2 text-[11px]"
            >
              <ListOrdered className="h-3 w-3 mr-1" aria-hidden="true" />
              Toggle sequential
            </Button>
          )}
        </div>
      )}

      <div className="flex items-center justify-end gap-1.5 pt-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isBusy}
          onClick={onClose}
          className="h-7 px-2.5 text-[11px]"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isBusy}
          className="h-7 px-3 text-[11px]"
        >
          Apply changes
        </Button>
      </div>
    </form>
  );
}
