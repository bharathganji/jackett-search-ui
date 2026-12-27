import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { ChevronDown, Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import { type MenuNavKey, getNextMenuIndex } from "@/lib/menuNavigation";

export interface ExportMenuButtonProps {
  onExportTxt?: (() => void) | undefined;
  onExportCsv?: (() => void) | undefined;
  onExportJson?: (() => void) | undefined;
  disabled?: boolean | undefined;
  align?: "left" | "right" | undefined;
  placement?: "top" | "bottom" | undefined;
  className?: string | undefined;
}

export function ExportMenuButton({
  onExportTxt,
  onExportCsv,
  onExportJson,
  disabled = false,
  align = "right",
  placement = "top",
  className,
}: ExportMenuButtonProps) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const { restoreFocus } = useFocusRestoration();

  const actions = [
    onExportTxt
      ? { id: "txt", label: "Magnets (.txt)", onRun: onExportTxt }
      : null,
    onExportCsv ? { id: "csv", label: "CSV (.csv)", onRun: onExportCsv } : null,
    onExportJson
      ? { id: "json", label: "JSON (.json)", onRun: onExportJson }
      : null,
  ].filter((a): a is { id: string; label: string; onRun: () => void } =>
    Boolean(a)
  );

  const closeMenu = useCallback(
    (returnFocus: boolean) => {
      setOpen(false);
      if (returnFocus) restoreFocus(() => triggerRef.current);
    },
    [restoreFocus]
  );

  useDismissibleLayer(open, () => closeMenu(true));

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        closeMenu(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [closeMenu, open]);

  if (actions.length === 0) return null;

  const handleMenuKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      closeMenu(true);
      return;
    }
    if (e.key === "Tab") {
      closeMenu(false);
      return;
    }
    if (
      e.key === "ArrowDown" ||
      e.key === "ArrowUp" ||
      e.key === "Home" ||
      e.key === "End"
    ) {
      e.preventDefault();
      const activeIndex = itemRefs.current.findIndex(
        (el) => el === document.activeElement
      );
      const nextIndex = getNextMenuIndex(
        activeIndex,
        e.key as MenuNavKey,
        actions.length
      );
      if (nextIndex >= 0) {
        itemRefs.current[nextIndex]?.focus();
      }
    }
  };

  return (
    <div ref={wrapperRef} className="relative inline-flex">
      <Button
        ref={triggerRef}
        type="button"
        variant="outline"
        size="sm"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => {
          setOpen((prev) => {
            const next = !prev;
            if (next) {
              requestAnimationFrame(() => itemRefs.current[0]?.focus());
            }
            return next;
          });
        }}
        className={
          className ?? "rounded-full h-8 px-3 text-xs font-semibold gap-1.5"
        }
      >
        <Download className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Export</span>
        <ChevronDown className="h-3 w-3 opacity-70" aria-hidden="true" />
      </Button>

      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Export format"
          onKeyDown={handleMenuKeyDown}
          className={`absolute z-30 min-w-[160px] rounded-xl border border-border bg-popover p-1 shadow-lg ${
            placement === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5"
          } ${align === "right" ? "right-0" : "left-0"}`}
        >
          {actions.map((action, index) => (
            <button
              key={action.id}
              ref={(el) => {
                itemRefs.current[index] = el;
              }}
              type="button"
              role="menuitem"
              onClick={() => {
                action.onRun();
                closeMenu(true);
              }}
              className="w-full text-left rounded-lg px-2.5 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary/80 focus-visible:outline-none focus-visible:bg-secondary/80 focus-visible:ring-2 focus-visible:ring-ring transition-colors"
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
