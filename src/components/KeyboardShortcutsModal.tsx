import { useId, useRef, useSyncExternalStore } from "react";

import { Keyboard, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { ScrollableRegion } from "@/components/ui/scrollable-region";
import { useAnnouncer } from "@/hooks/useAnnouncer";
import {
  getToastAutoDismissDisabled,
  setToastAutoDismissDisabled,
  subscribeToastAutoDismissDisabled,
} from "@/lib/toast";

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
  restoreFocusTo?: HTMLElement | null;
  singleKeyShortcutsEnabled?: boolean | undefined;
  onToggleSingleKeyShortcuts?: (() => void) | undefined;
}

const SHORTCUT_ITEMS: Array<{
  keys: string[];
  description: string;
  isSingleKey?: boolean;
}> = [
  { keys: ["Ctrl", "K"], description: "Focus main search input (or Cmd+K)" },
  {
    keys: ["Alt+Shift+I"],
    description: "Toggle Incognito mode (pauses history, URL & cache)",
  },
  { keys: ["/"], description: "Focus fuzzy results filter", isSingleKey: true },
  {
    keys: ["j", "↓"],
    description: "Move to next result row",
    isSingleKey: true,
  },
  {
    keys: ["k", "↑"],
    description: "Move to previous result row",
    isSingleKey: true,
  },
  { keys: ["Home", "End"], description: "Jump to first or last result" },
  {
    keys: ["c", "Enter"],
    description: "Copy magnet or download active row",
    isSingleKey: true,
  },
  {
    keys: ["o"],
    description: "Open source details page in new tab",
    isSingleKey: true,
  },
  {
    keys: ["d"],
    description: "Open torrent details drawer for active row",
    isSingleKey: true,
  },
  { keys: ["s"], description: "Bookmark / save active row", isSingleKey: true },
  {
    keys: ["q"],
    description: "Send active result to download client",
    isSingleKey: true,
  },
  {
    keys: ["?"],
    description: "Toggle keyboard shortcuts help",
    isSingleKey: true,
  },
  { keys: ["Esc"], description: "Blur filter, close modal, or clear row" },
];

export function KeyboardShortcutsModal({
  open,
  onClose,
  restoreFocusTo,
  singleKeyShortcutsEnabled = true,
  onToggleSingleKeyShortcuts,
}: KeyboardShortcutsModalProps) {
  const titleId = useId();
  const switchLabelId = useId();
  const autoDismissLabelId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const { announcePolite } = useAnnouncer();
  const toastAutoDismissDisabled = useSyncExternalStore(
    subscribeToastAutoDismissDisabled,
    getToastAutoDismissDisabled,
    getToastAutoDismissDisabled
  );
  const autoDismissEnabled = !toastAutoDismissDisabled;

  if (!open) return null;

  const handleToggle = () => {
    if (!onToggleSingleKeyShortcuts) return;
    const nextEnabled = !singleKeyShortcutsEnabled;
    onToggleSingleKeyShortcuts();
    announcePolite(
      nextEnabled
        ? "Single-key shortcuts enabled"
        : "Single-key shortcuts disabled"
    );
  };

  const handleToggleAutoDismiss = () => {
    const nextDisabled = !toastAutoDismissDisabled;
    setToastAutoDismissDisabled(nextDisabled);
    announcePolite(
      nextDisabled
        ? "Auto-dismiss notifications disabled"
        : "Auto-dismiss notifications enabled"
    );
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      labelledBy={titleId}
      initialFocusRef={closeBtnRef}
      restoreFocusTo={restoreFocusTo}
      backdropClassName="bg-black/40 backdrop-blur-[1px]"
      panelClassName="w-full max-w-md rounded-2xl border border-border bg-background shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-border/60">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-primary/10 text-primary">
            <Keyboard className="h-4 w-4" aria-hidden="true" />
          </div>
          <h2 id={titleId} className="text-base font-bold text-foreground">
            Keyboard Shortcuts
          </h2>
        </div>
        <Button
          ref={closeBtnRef}
          type="button"
          variant="ghost"
          size="icon"
          onClick={onClose}
          aria-label="Close keyboard shortcuts"
          className="h-8 w-8 rounded-full"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      {onToggleSingleKeyShortcuts && (
        <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-border/40 bg-secondary/20">
          <div className="min-w-0">
            <p
              id={switchLabelId}
              className="text-xs font-semibold text-foreground"
            >
              Enable single-key shortcuts
            </p>
            <p className="text-[11px] text-muted-foreground">
              Disable to prevent accidental triggers with speech input (arrows,
              Enter, Esc, and Ctrl/Cmd+K always work)
            </p>
          </div>
          <Button
            type="button"
            role="switch"
            aria-checked={singleKeyShortcutsEnabled}
            aria-labelledby={switchLabelId}
            variant={singleKeyShortcutsEnabled ? "default" : "outline"}
            size="sm"
            onClick={handleToggle}
            className="h-7 px-3 rounded-full text-xs font-semibold shrink-0"
          >
            {singleKeyShortcutsEnabled ? "On" : "Off"}
          </Button>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-border/40 bg-secondary/20">
        <div className="min-w-0">
          <p
            id={autoDismissLabelId}
            className="text-xs font-semibold text-foreground"
          >
            Auto-dismiss notifications
          </p>
          <p className="text-[11px] text-muted-foreground">
            Turn off to keep status notifications open until you dismiss them
            (errors always stay open)
          </p>
        </div>
        <Button
          type="button"
          role="switch"
          aria-checked={autoDismissEnabled}
          aria-labelledby={autoDismissLabelId}
          variant={autoDismissEnabled ? "default" : "outline"}
          size="sm"
          onClick={handleToggleAutoDismiss}
          className="h-7 px-3 rounded-full text-xs font-semibold shrink-0"
        >
          {autoDismissEnabled ? "On" : "Off"}
        </Button>
      </div>

      <ScrollableRegion
        as="div"
        aria-label="Keyboard shortcuts list"
        className="flex-1 min-h-0 p-5 overflow-y-auto focus-visible:outline-none focus-visible:ring-inset"
      >
        <ul className="divide-y divide-border/40 text-sm">
          {SHORTCUT_ITEMS.map(({ keys, description, isSingleKey }) => {
            const isDimmed = Boolean(isSingleKey && !singleKeyShortcutsEnabled);
            return (
              <li
                key={description}
                className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0"
              >
                <span className="inline-flex flex-wrap items-center gap-2 min-w-0 text-xs sm:text-sm">
                  <span
                    className={
                      isDimmed
                        ? "text-muted-foreground line-through"
                        : "text-foreground/90"
                    }
                  >
                    {description}
                  </span>
                  {isDimmed && (
                    <span className="inline-flex items-center rounded-md border border-border/60 bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      Disabled
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-1 shrink-0">
                  {keys.map((key, idx) => (
                    <span key={key} className="inline-flex items-center gap-1">
                      {idx > 0 && (
                        <span className="text-[10px] text-muted-foreground">
                          /
                        </span>
                      )}
                      <kbd
                        className={`px-2 py-0.5 text-xs font-mono font-semibold bg-secondary border border-border rounded-md shadow-xs ${
                          isDimmed
                            ? "text-muted-foreground line-through"
                            : "text-foreground"
                        }`}
                      >
                        {key}
                      </kbd>
                    </span>
                  ))}
                </span>
              </li>
            );
          })}
        </ul>
      </ScrollableRegion>
    </ModalDialog>
  );
}
