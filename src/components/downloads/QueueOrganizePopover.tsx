import { SlidersHorizontal, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import type {
  DownloadClientInfo,
  DownloadTorrentMetadataRequest,
} from "@/lib/api";

import { QueueOrganizeLimitsGrid } from "./QueueOrganizeLimitsGrid";
import {
  QueueOrganizePriorityActions,
  type QueuePriorityAction,
} from "./QueueOrganizePriorityActions";
import { useQueueOrganizeForm } from "./useQueueOrganizeForm";

export interface QueueOrganizePopoverProps {
  id?: string | undefined;
  client?: DownloadClientInfo | undefined;
  hashes: string[];
  initialCategory?: string | null | undefined;
  initialTags?: string[] | undefined;
  initialSavePath?: string | null | undefined;
  initialSequential?: boolean | null | undefined;
  initialFirstLastPiecePrio?: boolean | null | undefined;
  initialRatioLimit?: number | null | undefined;
  initialSeedingTimeLimit?: number | null | undefined;
  initialDownloadLimit?: number | null | undefined;
  initialUploadLimit?: number | null | undefined;
  disabled?: boolean | undefined;
  onUpdateMetadata: (
    payload: Omit<DownloadTorrentMetadataRequest, "client_id">
  ) => Promise<boolean>;
  onPriorityAction?:
    ((action: QueuePriorityAction) => Promise<boolean> | void) | undefined;
  onClose: () => void;
}

export function QueueOrganizePopover({
  id,
  client,
  hashes,
  initialCategory = "",
  initialTags = [],
  initialSavePath = "",
  initialSequential = null,
  initialFirstLastPiecePrio = null,
  initialRatioLimit = null,
  initialSeedingTimeLimit = null,
  initialDownloadLimit = null,
  initialUploadLimit = null,
  disabled = false,
  onUpdateMetadata,
  onPriorityAction,
  onClose,
}: QueueOrganizePopoverProps) {
  const {
    category,
    setCategory,
    setCategoryTouched,
    addTagsInput,
    setAddTagsInput,
    removeTagsInput,
    setRemoveTagsInput,
    savePath,
    setSavePath,
    setSavePathTouched,
    limits,
    limitsErrors,
    isBusy,
    supportsCategories,
    supportsTags,
    supportsSavePath,
    updateLimit,
    appendTag,
    handleApply,
  } = useQueueOrganizeForm({
    client,
    hashes,
    initialCategory,
    initialSavePath,
    initialRatioLimit,
    initialSeedingTimeLimit,
    initialDownloadLimit,
    initialUploadLimit,
    disabled,
    onUpdateMetadata,
    onClose,
  });

  useDismissibleLayer(true, onClose);

  const supportsSequential = client?.type !== "transmission";
  const isSingleTorrent = hashes.length === 1;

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

      <QueueOrganizeLimitsGrid
        id={id ?? `organize-${hashes[0] ?? "bulk"}`}
        ratioLimit={limits.ratio}
        seedTimeLimit={limits.seedTime}
        downloadLimit={limits.dl}
        uploadLimit={limits.ul}
        disabled={isBusy}
        errors={limitsErrors}
        onRatioChange={(v) => updateLimit("ratio", "ratio", v)}
        onSeedTimeChange={(v) => updateLimit("seedTime", "seedTime", v)}
        onDownloadLimitChange={(v) => updateLimit("dl", "downloadLimit", v)}
        onUploadLimitChange={(v) => updateLimit("ul", "uploadLimit", v)}
      />

      {onPriorityAction && (
        <QueueOrganizePriorityActions
          disabled={isBusy}
          isSingleTorrent={isSingleTorrent}
          supportsSequential={supportsSequential}
          initialSequential={initialSequential}
          initialFirstLastPiecePrio={initialFirstLastPiecePrio}
          onPriorityAction={onPriorityAction}
        />
      )}

      <div className="flex items-center justify-end gap-1.5 pt-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          pending={isBusy}
          onClick={onClose}
          className="h-7 px-2.5 text-[11px]"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          pending={isBusy}
          className="h-7 px-3 text-[11px]"
        >
          Apply changes
        </Button>
      </div>
    </form>
  );
}
