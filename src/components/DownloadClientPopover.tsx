import { useEffect, useId, useRef, useState } from "react";

import { ChevronDown, HardDriveDownload, PauseCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { DownloadClientInfo } from "@/lib/api";

interface DownloadClientPopoverProps {
  clients: DownloadClientInfo[];
  activeClient: DownloadClientInfo | null;
  selectedClientId: string;
  onSelectClient: (clientId: string) => void;
  category: string;
  onCategoryChange: (category: string) => void;
  paused: boolean;
  onPausedChange: (paused: boolean) => void;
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
}: DownloadClientPopoverProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();
  const clientSelectId = useId();
  const categorySelectId = useId();
  const pausedToggleId = useId();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [open]);

  if (!activeClient || clients.length === 0) {
    return null;
  }

  const categories = activeClient.categories ?? [];
  const supportsCategories =
    activeClient.supports_categories && categories.length > 0;
  const supportsPaused = activeClient.supports_paused;
  const isReachable = activeClient.reachable;

  return (
    <div ref={containerRef} className="relative">
      <Button
        ref={triggerRef}
        type="button"
        variant="outline"
        size="sm"
        aria-expanded={open}
        aria-controls={popoverId}
        aria-haspopup="dialog"
        aria-label={`Download client settings (${activeClient.name})`}
        onClick={() => setOpen((prev) => !prev)}
        className="h-9 px-3 rounded-full border-border/80 bg-background hover:bg-primary/5 hover:border-primary/50 gap-1.5 shadow-sm"
      >
        <span
          aria-hidden="true"
          className={`h-2 w-2 rounded-full shrink-0 ${isReachable ? "bg-emerald-500" : "bg-amber-500"}`}
        />
        <HardDriveDownload
          className="h-4 w-4 text-primary shrink-0"
          aria-hidden="true"
        />
        <span className="text-xs font-semibold hidden md:inline max-w-[110px] truncate">
          {activeClient.name}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </Button>

      {open && (
        <div
          id={popoverId}
          role="dialog"
          aria-label="Download client configuration"
          className="absolute right-0 mt-2 w-72 rounded-xl border border-border bg-background shadow-xl z-40 p-4 space-y-3.5 animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-2.5">
            <div className="min-w-0">
              <p className="text-xs font-bold text-foreground truncate">
                {activeClient.name}
              </p>
              <p className="text-[11px] text-muted-foreground capitalize">
                {activeClient.type} ·{" "}
                {isReachable ? "Connected" : "Unreachable"}
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold border ${
                isReachable
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                  : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${isReachable ? "bg-emerald-500" : "bg-amber-500"}`}
              />
              {isReachable ? "Ready" : "Offline"}
            </span>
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
            </div>
          )}

          {supportsPaused && (
            <label
              htmlFor={pausedToggleId}
              className="flex items-center justify-between gap-2 pt-1 cursor-pointer select-none"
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
      )}
    </div>
  );
}
