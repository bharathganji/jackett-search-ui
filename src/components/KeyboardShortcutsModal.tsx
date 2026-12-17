import { useEffect, useId, useRef } from "react";

import { Keyboard, X } from "lucide-react";

import { Button } from "@/components/ui/button";

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
  restoreFocusTo?: HTMLElement | null;
}

const SHORTCUT_ITEMS: Array<{ keys: string[]; description: string }> = [
  { keys: ["Ctrl", "K"], description: "Focus main search input (or Cmd+K)" },
  { keys: ["/"], description: "Focus fuzzy results filter" },
  { keys: ["j", "↓"], description: "Move to next result row" },
  { keys: ["k", "↑"], description: "Move to previous result row" },
  { keys: ["Home", "End"], description: "Jump to first or last result" },
  { keys: ["c", "Enter"], description: "Copy magnet or download active row" },
  { keys: ["o"], description: "Open source details page in new tab" },
  { keys: ["d"], description: "Open torrent details drawer for active row" },
  { keys: ["s"], description: "Bookmark / save active row" },
  { keys: ["?"], description: "Toggle keyboard shortcuts help" },
  { keys: ["Esc"], description: "Blur filter, close modal, or clear row" },
];

export function KeyboardShortcutsModal({
  open,
  onClose,
  restoreFocusTo,
}: KeyboardShortcutsModalProps) {
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      restoreFocusTo?.focus();
    };
  }, [open, onClose, restoreFocusTo]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
        onClick={onClose}
      />

      {/* Modal Card */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-background shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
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

        <div className="p-5 max-h-[70vh] overflow-y-auto">
          <ul className="divide-y divide-border/40 text-sm">
            {SHORTCUT_ITEMS.map(({ keys, description }) => (
              <li
                key={description}
                className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0"
              >
                <span className="text-foreground/90 text-xs sm:text-sm">
                  {description}
                </span>
                <span className="flex items-center gap-1 shrink-0">
                  {keys.map((key, idx) => (
                    <span key={key} className="inline-flex items-center gap-1">
                      {idx > 0 && (
                        <span className="text-[10px] text-muted-foreground">
                          /
                        </span>
                      )}
                      <kbd className="px-2 py-0.5 text-xs font-mono font-semibold bg-secondary border border-border rounded-md text-foreground shadow-xs">
                        {key}
                      </kbd>
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
