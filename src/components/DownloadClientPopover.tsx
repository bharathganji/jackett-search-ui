import { useId, useRef, useState } from "react";

import {
  ChevronDown,
  HardDriveDownload,
  PauseCircle,
  RefreshCw,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PopoverDialog } from "@/components/ui/popover-dialog";
import { PopoverTriggerButton } from "@/components/ui/popover-trigger";
import type { DownloadClientInfo } from "@/lib/api";

import { TagChipsInput } from "./downloads/TagChipsInput";

interface DownloadClientPopoverProps {
  clients: DownloadClientInfo[];
  activeClient: DownloadClientInfo | null;
  selectedClientId: string;
  onSelectClient: (clientId: string) => void;
  category: string;
  onCategoryChange: (category: string) => void;
  paused: boolean;
  onPausedChange: (paused: boolean) => void;
  tags?: string[] | undefined;
  onTagsChange?: ((tags: string[]) => void) | undefined;
  savePath?: string | undefined;
  onSavePathChange?: ((savePath: string) => void) | undefined;
  refreshing?: boolean | undefined;
  onRefresh?: (() => Promise<boolean> | void) | undefined;
}

export function DownloadClientPopover({
  clients,
  activeClient,
  selectedClientId,
  onSelectClient,
  category,
  onCategoryChange,
  paused,
  onPausedChange,
  tags = [],
  onTagsChange,
  savePath = "",
  onSavePathChange,
  refreshing = false,
  onRefresh,
}: DownloadClientPopoverProps) {
  const [open, setOpen] = useState(false);
  const [statusAnnouncement, setStatusAnnouncement] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();
  const clientSelectId = useId();
  const categorySelectId = useId();
  const categoryListId = useId();
  const savePathInputId = useId();
  const pausedToggleId = useId();

  if (!activeClient || clients.length === 0) {
    return null;
  }

  const categories = activeClient.categories ?? [];
  const supportsCategories = activeClient.supports_categories;
  const supportsPaused = activeClient.supports_paused;
  const supportsTags = activeClient.supports_tags && Boolean(onTagsChange);
  const supportsSavePath =
    activeClient.supports_save_path && Boolean(onSavePathChange);
  const isReachable = activeClient.reachable;

  const effectiveCategory = category || activeClient.default_category || "";
  const resolvedCategoryPath =
    (effectiveCategory &&
      activeClient.category_save_paths?.[effectiveCategory]) ||
    null;

  const handleRefresh = async () => {
    if (!onRefresh || refreshing) return;
    setStatusAnnouncement("Refreshing download client settings...");
    await onRefresh();
    setStatusAnnouncement("Download client settings refreshed.");
  };

  return (
    <div className="relative">
      <PopoverTriggerButton
        ref={triggerRef}
        open={open}
        controlsId={popoverId}
        variant="outline"
        size="sm"
        onClick={() => setOpen((prev) => !prev)}
        className="h-9 px-3 rounded-full border-border/80 bg-background hover:bg-primary/5 hover:border-primary/50 gap-1.5 shadow-sm"
      >
        <span
          aria-hidden="true"
          className={`h-2 w-2 rounded-full shrink-0 ${isReachable ? "bg-badge-success" : "bg-badge-warning"}`}
        />
        <HardDriveDownload
          className="h-4 w-4 text-primary shrink-0"
          aria-hidden="true"
        />
        <span className="text-xs font-semibold sr-only md:not-sr-only md:inline max-w-[110px] truncate">
          {activeClient.name}
        </span>
        <span className="sr-only"> download client settings</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </PopoverTriggerButton>

      <PopoverDialog
        open={open}
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
        id={popoverId}
        ariaLabel="Download client configuration"
        className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-background shadow-xl z-40 p-4 space-y-3.5 animate-in fade-in zoom-in-95 duration-150"
      >
        <div role="status" aria-live="polite" className="sr-only">
          {statusAnnouncement}
        </div>

        <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-2.5">
          <div className="min-w-0">
            <p className="text-xs font-bold text-foreground truncate">
              {activeClient.name}
            </p>
            <p className="text-[11px] text-muted-foreground capitalize">
              {activeClient.type} · {isReachable ? "Connected" : "Unreachable"}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onRefresh && (
              <Button
                type="button"
                variant="ghost"
                size="minIcon"
                disabled={refreshing}
                onClick={() => void handleRefresh()}
                aria-label="Refresh download clients"
                title="Refresh client categories, tags, and status"
                className="h-7 w-7 rounded-full text-muted-foreground hover:text-foreground"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
              </Button>
            )}
            <Badge
              as="span"
              variant={isReachable ? "successSoft" : "warningSoft"}
              className="rounded-full px-2 py-0.5 text-[10px] gap-1"
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${isReachable ? "bg-badge-success" : "bg-badge-warning"}`}
              />
              {isReachable ? "Ready" : "Offline"}
            </Badge>
          </div>
        </div>

        {clients.length > 1 && (
          <div className="space-y-1">
            <label
              htmlFor={clientSelectId}
              className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Target Client
            </label>
            <select
              id={clientSelectId}
              value={selectedClientId}
              onChange={(e) => onSelectClient(e.target.value)}
              className="w-full h-9 rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {client.name} ({client.type})
                </option>
              ))}
            </select>
          </div>
        )}

        {supportsCategories && (
          <div className="space-y-1">
            <label
              htmlFor={categorySelectId}
              className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Category
            </label>
            {categories.length > 0 ? (
              <select
                id={categorySelectId}
                value={category}
                onChange={(e) => onCategoryChange(e.target.value)}
                className="w-full h-9 rounded-lg border border-input bg-background px-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                <option value="">
                  {activeClient.default_category
                    ? `Default (${activeClient.default_category})`
                    : "Default (none)"}
                </option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            ) : (
              <>
                <input
                  id={categorySelectId}
                  type="text"
                  list={categoryListId}
                  value={category}
                  onChange={(e) => onCategoryChange(e.target.value)}
                  placeholder={
                    activeClient.default_category
                      ? `Default (${activeClient.default_category})`
                      : "Enter category..."
                  }
                  className="w-full h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
                <datalist id={categoryListId} />
              </>
            )}
            {resolvedCategoryPath && (
              <p className="text-[11px] text-muted-foreground truncate">
                Save path:{" "}
                <span className="font-mono text-foreground/80">
                  {resolvedCategoryPath}
                </span>
              </p>
            )}
          </div>
        )}

        {supportsTags && onTagsChange && (
          <TagChipsInput
            label={activeClient.type === "transmission" ? "Labels" : "Tags"}
            tags={tags}
            availableTags={activeClient.available_tags ?? []}
            onChange={onTagsChange}
            placeholder={
              activeClient.type === "transmission"
                ? "Add label..."
                : "Add tag..."
            }
          />
        )}

        {supportsSavePath && onSavePathChange && (
          <div className="space-y-1">
            <label
              htmlFor={savePathInputId}
              className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Save Path
            </label>
            <input
              id={savePathInputId}
              type="text"
              value={savePath}
              onChange={(e) => onSavePathChange(e.target.value)}
              placeholder={
                activeClient.default_save_path || "/downloads/complete"
              }
              className="w-full h-8 rounded-lg border border-input bg-background px-2.5 text-xs font-mono text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
        )}

        {supportsPaused && (
          <label
            htmlFor={pausedToggleId}
            className="flex items-center justify-between gap-2 min-h-6 pt-1 cursor-pointer select-none"
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
              <PauseCircle
                className="h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              Start paused
            </span>
            <input
              id={pausedToggleId}
              type="checkbox"
              checked={paused}
              onChange={(e) => onPausedChange(e.target.checked)}
              className="h-4 w-4 rounded border-input accent-primary cursor-pointer"
            />
          </label>
        )}
      </PopoverDialog>
    </div>
  );
}
