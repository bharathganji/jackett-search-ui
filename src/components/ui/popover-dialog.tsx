import { type ReactNode, type RefObject, useEffect, useRef } from "react";

import { getFocusableElements } from "@/hooks/useFocusTrap";
import { cn } from "@/lib/utils";

export interface PopoverDialogProps {
  open: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null> | undefined;
  id?: string | undefined;
  ariaLabel?: string | undefined;
  labelledBy?: string | undefined;
  className?: string | undefined;
  children: ReactNode;
}

export function PopoverDialog({
  open,
  onClose,
  triggerRef,
  initialFocusRef,
  id,
  ariaLabel,
  labelledBy,
  className,
  children,
}: PopoverDialogProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const panel = panelRef.current;
    if (!panel) return;

    const focusTarget = initialFocusRef?.current;
    if (focusTarget && focusTarget.isConnected) {
      focusTarget.focus();
    } else {
      const focusables = getFocusableElements(panel);
      if (focusables.length > 0) {
        focusables[0]!.focus();
      } else {
        panel.focus();
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      onCloseRef.current();
      const trigger = triggerRef.current;
      if (trigger && trigger.isConnected) {
        trigger.focus();
      }
    };

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (panel.contains(target)) return;
      if (triggerRef.current && triggerRef.current.contains(target)) return;
      onCloseRef.current();
    };

    const handleFocusOut = (event: FocusEvent) => {
      const nextTarget = event.relatedTarget as Node | null;
      if (!nextTarget) return;
      if (panel.contains(nextTarget)) return;
      if (triggerRef.current && triggerRef.current.contains(nextTarget)) return;
      onCloseRef.current();
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleMouseDown);
    panel.addEventListener("focusout", handleFocusOut);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleMouseDown);
      panel.removeEventListener("focusout", handleFocusOut);
    };
  }, [open, initialFocusRef, triggerRef]);

  if (!open) return null;

  return (
    <div
      ref={panelRef}
      id={id}
      role="dialog"
      aria-label={ariaLabel}
      aria-labelledby={labelledBy}
      tabIndex={-1}
      className={cn("focus:outline-none", className)}
    >
      {children}
    </div>
  );
}
