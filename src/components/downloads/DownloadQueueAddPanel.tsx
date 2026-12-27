import { useId, useMemo, useState } from "react";

import { AlertCircle, Loader2, Send } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  type DownloadClientInfo,
  type DownloadSendItem,
  type DownloadSendResponse,
  MAX_DOWNLOAD_SEND_ITEMS,
} from "@/lib/api";
import {
  type SendRawLinksOptions,
  parseRawDownloadLinks,
  sendRawLinksToClient,
} from "@/lib/rawDownloadLinks";
import { toast } from "@/lib/toast";

export interface DownloadQueueAddPanelProps {
  activeClient: DownloadClientInfo;
  onClose: () => void;
  onAdded: () => void;
  onSendRawLinks?:
    | ((
        clientId: string,
        items: DownloadSendItem[],
        options?: SendRawLinksOptions
      ) => Promise<DownloadSendResponse>)
    | undefined;
}

export function DownloadQueueAddPanel({
  activeClient,
  onClose,
  onAdded,
  onSendRawLinks,
}: DownloadQueueAddPanelProps) {
  const textareaId = useId();
  const categoryId = useId();
  const savePathId = useId();
  const tagsId = useId();
  const pausedId = useId();

  const [rawText, setRawText] = useState("");
  const [category, setCategory] = useState(activeClient.default_category ?? "");
  const [savePath, setSavePath] = useState("");
  const [tagsInput, setTagsInput] = useState(
    (activeClient.default_tags ?? []).join(", ")
  );
  const [paused, setPaused] = useState(Boolean(activeClient.default_paused));
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const parsed = useMemo(
    () => parseRawDownloadLinks(rawText, MAX_DOWNLOAD_SEND_ITEMS),
    [rawText]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsed.items.length === 0 || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const tags = tagsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const sender = onSendRawLinks ?? sendRawLinksToClient;
      const response = await sender(activeClient.id, parsed.items, {
        category: activeClient.supports_categories
          ? category.trim() || undefined
          : undefined,
        savePath: activeClient.supports_save_path
          ? savePath.trim() || undefined
          : undefined,
        tags: activeClient.supports_tags && tags.length > 0 ? tags : undefined,
        paused: activeClient.supports_paused ? paused : undefined,
      });

      const addedCount = response.queued + (response.duplicates ?? 0);
      if (addedCount > 0) {
        onAdded();
      }

      if (response.failed === 0) {
        const dupNote =
          (response.duplicates ?? 0) > 0
            ? ` (${response.duplicates} already in client)`
            : "";
        toast.success(
          `Added ${response.queued} torrent${response.queued === 1 ? "" : "s"} to ${activeClient.name}${dupNote}`
        );
        setRawText("");
        onClose();
      } else {
        const failedLines = response.results
          .filter((r) => r.status === "failed")
          .map((r) => `${r.title ?? "Item"}: ${r.error ?? "Failed"}`)
          .join("; ");
        setSubmitError(
          `Queued ${response.queued}, failed ${response.failed}: ${failedLines}`
        );
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to send links to client"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      aria-label="Add magnet or Jackett torrent links"
      className="px-5 py-3.5 border-b border-border/60 bg-secondary/25 space-y-3"
    >
      <div className="space-y-1.5">
        <label
          htmlFor={textareaId}
          className="text-xs font-semibold text-foreground flex items-center justify-between gap-2"
        >
          <span>Paste magnet URIs or Jackett /dl/ URLs (one per line)</span>
          {parsed.items.length > 0 && (
            <span className="text-[11px] font-mono text-primary tabular-nums">
              {parsed.items.length} ready
            </span>
          )}
        </label>
        <textarea
          id={textareaId}
          rows={3}
          value={rawText}
          onChange={(e) => {
            setRawText(e.target.value);
            if (submitError) setSubmitError(null);
          }}
          placeholder={"magnet:?xt=urn:btih:...\nhttps://jackett.local/dl/..."}
          className="w-full rounded-xl border border-control-border bg-background px-3 py-2 text-xs font-mono text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-y"
        />
      </div>

      {(parsed.rejected.length > 0 || parsed.truncatedCount > 0) && (
        <div className="rounded-lg border border-badge-warning-soft-border bg-badge-warning-soft px-2.5 py-1.5 text-[11px] text-badge-warning-soft-foreground space-y-0.5">
          {parsed.rejected.length > 0 && (
            <p>
              {parsed.rejected.length} line
              {parsed.rejected.length === 1 ? "" : "s"} skipped:{" "}
              {parsed.rejected[0]?.reason}
            </p>
          )}
          {parsed.truncatedCount > 0 && (
            <p>
              Maximum {MAX_DOWNLOAD_SEND_ITEMS} links per batch (
              {parsed.truncatedCount} extra omitted).
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {activeClient.supports_categories && (
          <div className="space-y-1">
            <label
              htmlFor={categoryId}
              className="text-[11px] font-semibold text-muted-foreground"
            >
              Category
            </label>
            <Input
              id={categoryId}
              size="sm"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. movies"
            />
          </div>
        )}
        {activeClient.supports_save_path && (
          <div className="space-y-1">
            <label
              htmlFor={savePathId}
              className="text-[11px] font-semibold text-muted-foreground"
            >
              Save path
            </label>
            <Input
              id={savePathId}
              size="sm"
              value={savePath}
              onChange={(e) => setSavePath(e.target.value)}
              placeholder="/downloads/movies"
            />
          </div>
        )}
        {activeClient.supports_tags && (
          <div className="space-y-1 sm:col-span-2">
            <label
              htmlFor={tagsId}
              className="text-[11px] font-semibold text-muted-foreground"
            >
              Tags (comma-separated)
            </label>
            <Input
              id={tagsId}
              size="sm"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="4k, manual"
            />
          </div>
        )}
      </div>

      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-1.5 rounded-lg border border-badge-destructive-soft-border bg-badge-destructive-soft px-2.5 py-1.5 text-[11px] text-badge-destructive-soft-foreground"
        >
          <AlertCircle
            className="h-3.5 w-3.5 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>{submitError}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        {activeClient.supports_paused ? (
          <label
            htmlFor={pausedId}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground cursor-pointer"
          >
            <input
              id={pausedId}
              type="checkbox"
              checked={paused}
              onChange={(e) => setPaused(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-control-border accent-primary"
            />
            <span>Add paused</span>
          </label>
        ) : (
          <span />
        )}

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 rounded-full px-3 text-xs font-semibold"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={parsed.items.length === 0 || submitting}
            className="h-8 rounded-full px-3.5 text-xs font-semibold gap-1.5"
          >
            {submitting ? (
              <Loader2
                className="h-3.5 w-3.5 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {submitting
                ? "Sending..."
                : `Send ${parsed.items.length || ""} to ${activeClient.name}`}
            </span>
          </Button>
        </div>
      </div>
    </form>
  );
}
