import { useEffect, useId, useRef, useState } from "react";

import {
  AlertCircle,
  ChevronDown,
  HardDriveDownload,
  PauseCircle,
  RefreshCw,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PopoverDialog } from "@/components/ui/popover-dialog";
import { PopoverTriggerButton } from "@/components/ui/popover-trigger";
import { Select } from "@/components/ui/select";
import { StatusIndicator } from "@/components/ui/status-indicator";
import { Tabs, TabsList, TabsPanel, TabsTrigger } from "@/components/ui/tabs";
import { useAnnouncer } from "@/hooks/useAnnouncer";
import type { DownloadClientInfo } from "@/lib/api";
import {
  type ClientRoutingRules,
  type DownloadRoutingRule,
  countRoutingRules,
} from "@/lib/downloadRouting";

import { DownloadRoutingRulesEditor } from "./downloads/DownloadRoutingRulesEditor";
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
  routingRules?: ClientRoutingRules | undefined;
  onSetRoutingRule?:
    | ((parentGroupId: number, rule: DownloadRoutingRule | null) => void)
    | undefined;
  onClearAllRoutingRules?: (() => void) | undefined;
  refreshing?: boolean | undefined;
  error?: string | null | undefined;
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
  routingRules,
  onSetRoutingRule,
  onClearAllRoutingRules,
  refreshing = false,
  error = null,
  onRefresh,
}: DownloadClientPopoverProps) {
  const [open, setOpen] = useState(false);
  const [activeView, setActiveView] = useState<"defaults" | "routing">(
    "defaults"
  );
  const [statusAnnouncement, setStatusAnnouncement] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const lastAnnouncedErrorRef = useRef<string | null>(null);
  const { announceAssertive } = useAnnouncer();
  const popoverId = useId();
  const clientSelectId = useId();
  const categorySelectId = useId();
  const categoryListId = useId();
  const savePathInputId = useId();
  const pausedToggleId = useId();

  useEffect(() => {
    if (error && error !== lastAnnouncedErrorRef.current) {
      lastAnnouncedErrorRef.current = error;
      announceAssertive(`Download client error: ${error}`);
    } else if (!error) {
      lastAnnouncedErrorRef.current = null;
    }
  }, [announceAssertive, error]);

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
  const routingRuleCount = countRoutingRules(routingRules);
  const canEditRoutingRules = Boolean(onSetRoutingRule);

  const effectiveCategory = category || activeClient.default_category || "";
  const resolvedCategoryPath =
    (effectiveCategory &&
      activeClient.category_save_paths?.[effectiveCategory]) ||
    null;

  const handleRefresh = async () => {
    if (!onRefresh || refreshing) return;
    setStatusAnnouncement("Refreshing download client settings...");
    const result = await onRefresh();
    if (result === true) {
      setStatusAnnouncement("Download client settings refreshed.");
    } else {
      setStatusAnnouncement("");
    }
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
        <HardDriveDownload
          className="h-4 w-4 text-primary shrink-0"
          aria-hidden="true"
        />
        <span className="text-xs font-semibold sr-only md:not-sr-only md:inline max-w-[110px] truncate">
          {activeClient.name}
        </span>
        <StatusIndicator
          tone={isReachable ? "success" : "warning"}
          label={isReachable ? "Connected" : "Offline"}
          compactResponsive
          className="px-1.5 py-0 text-[10px]"
        />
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
        placement="bottom"
        align="right"
        ariaLabel="Download client configuration"
        className="w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-background shadow-xl z-40 p-4 space-y-3.5 animate-in fade-in duration-150"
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
            <StatusIndicator
              tone={isReachable ? "success" : "warning"}
              label={isReachable ? "Ready" : "Offline"}
              className="rounded-full px-2 py-0.5 text-[10px]"
            />
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start justify-between gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-[11px] text-destructive"
          >
            <div className="flex items-start gap-1.5 min-w-0">
              <AlertCircle
                className="h-3.5 w-3.5 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span className="break-words">{error}</span>
            </div>
            {onRefresh && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={refreshing}
                onClick={() => void handleRefresh()}
                className="h-6 px-2 text-[11px] shrink-0 border-destructive/40 text-destructive hover:bg-destructive/10"
              >
                Retry
              </Button>
            )}
          </div>
        )}

        {(() => {
          const defaultsContent = (
            <div className="space-y-3.5">
              {clients.length > 1 && (
                <div className="space-y-1">
                  <label
                    htmlFor={clientSelectId}
                    className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    Target Client
                  </label>
                  <Select
                    id={clientSelectId}
                    size="default"
                    value={selectedClientId}
                    onChange={(e) => onSelectClient(e.target.value)}
                    className="w-full"
                  >
                    {clients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.name} ({client.type})
                      </option>
                    ))}
                  </Select>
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
                    <Select
                      id={categorySelectId}
                      size="default"
                      value={category}
                      onChange={(e) => onCategoryChange(e.target.value)}
                      className="w-full"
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
                    </Select>
                  ) : (
                    <>
                      <Input
                        id={categorySelectId}
                        size="sm"
                        type="text"
                        list={categoryListId}
                        value={category}
                        onChange={(e) => onCategoryChange(e.target.value)}
                        placeholder={
                          activeClient.default_category
                            ? `Default (${activeClient.default_category})`
                            : "Enter category..."
                        }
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
                  label={
                    activeClient.type === "transmission" ? "Labels" : "Tags"
                  }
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
                  <Input
                    id={savePathInputId}
                    size="sm"
                    type="text"
                    value={savePath}
                    onChange={(e) => onSavePathChange(e.target.value)}
                    placeholder={
                      activeClient.default_save_path || "/downloads/complete"
                    }
                    className="font-mono"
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
            </div>
          );

          if (!canEditRoutingRules || !onSetRoutingRule) {
            return defaultsContent;
          }

          return (
            <Tabs
              value={activeView}
              onValueChange={setActiveView}
              className="space-y-3.5"
            >
              <TabsList
                aria-label="Download client settings sections"
                className="grid grid-cols-2 gap-1 rounded-lg bg-secondary/40 p-1"
              >
                <TabsTrigger
                  value="defaults"
                  className={`rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                    activeView === "defaults"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Defaults
                </TabsTrigger>
                <TabsTrigger
                  value="routing"
                  className={`rounded-md px-2 py-1 text-xs font-semibold transition-colors ${
                    activeView === "routing"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Routing Rules
                  {routingRuleCount > 0 ? ` (${routingRuleCount})` : ""}
                </TabsTrigger>
              </TabsList>

              <TabsPanel value="defaults">{defaultsContent}</TabsPanel>
              <TabsPanel value="routing">
                <DownloadRoutingRulesEditor
                  activeClient={activeClient}
                  routingRules={routingRules ?? {}}
                  onSetRoutingRule={onSetRoutingRule}
                  onClearAllRoutingRules={onClearAllRoutingRules}
                />
              </TabsPanel>
            </Tabs>
          );
        })()}
      </PopoverDialog>
    </div>
  );
}
