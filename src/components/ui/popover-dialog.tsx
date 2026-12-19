import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { getFocusableElements } from "@/hooks/useFocusTrap";
import { cn } from "@/lib/utils";

export type PopoverPlacement = "top" | "bottom" | "auto";
export type ResolvedPopoverSide = "top" | "bottom";
export type ResolvedPopoverPlacement = ResolvedPopoverSide;

const VIEWPORT_MARGIN_PX = 12;
const POPOVER_GAP_PX = 8;

export interface PopoverDialogProps {
  open: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null> | undefined;
  id?: string | undefined;
  ariaLabel?: string | undefined;
  labelledBy?: string | undefined;
  className?: string | undefined;
  placement?: PopoverPlacement | undefined;
  onResolvedPlacementChange?: ((side: ResolvedPopoverSide) => void) | undefined;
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
  placement,
  onResolvedPlacementChange,
  children,
}: PopoverDialogProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onResolvedPlacementChangeRef = useRef(onResolvedPlacementChange);
  onResolvedPlacementChangeRef.current = onResolvedPlacementChange;
  const wasOpenRef = useRef(false);
  const dismissedExternallyRef = useRef(false);

  const defaultSide: ResolvedPopoverSide =
    placement === "top" ? "top" : "bottom";
  const [resolvedSide, setResolvedSide] =
    useState<ResolvedPopoverSide>(defaultSide);
  const [clampedMaxHeight, setClampedMaxHeight] = useState<number | undefined>(
    undefined
  );

  const recomputePlacement = useCallback(() => {
    if (!placement) return;
    const trigger = triggerRef.current;
    const panel = panelRef.current;
    if (!trigger || !panel || typeof window === "undefined") return;

    const triggerRect = trigger.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();
    const viewportHeight = window.innerHeight;

    // Safe fallback for jsdom / SSR where layout rects are all zeros
    const hasZeroTriggerRect =
      triggerRect.top === 0 &&
      triggerRect.bottom === 0 &&
      triggerRect.width === 0 &&
      triggerRect.height === 0;
    if (hasZeroTriggerRect || viewportHeight <= 0) {
      const fallback: ResolvedPopoverSide =
        placement === "top" ? "top" : "bottom";
      setResolvedSide(fallback);
      setClampedMaxHeight(undefined);
      onResolvedPlacementChangeRef.current?.(fallback);
      return;
    }

    const spaceAbove = Math.max(
      0,
      triggerRect.top - VIEWPORT_MARGIN_PX - POPOVER_GAP_PX
    );
    const spaceBelow = Math.max(
      0,
      viewportHeight - triggerRect.bottom - VIEWPORT_MARGIN_PX - POPOVER_GAP_PX
    );
    const desiredHeight = Math.max(panel.scrollHeight, panelRect.height);

    let nextSide: ResolvedPopoverSide;
    if (placement === "auto") {
      if (desiredHeight > 0 && spaceBelow >= desiredHeight) {
        nextSide = "bottom";
      } else if (desiredHeight > 0 && spaceAbove >= desiredHeight) {
        nextSide = "top";
      } else {
        nextSide = spaceBelow >= spaceAbove ? "bottom" : "top";
      }
    } else if (placement === "top") {
      nextSide =
        desiredHeight > 0 &&
        spaceAbove < desiredHeight &&
        spaceBelow > spaceAbove
          ? "bottom"
          : "top";
    } else {
      nextSide =
        desiredHeight > 0 &&
        spaceBelow < desiredHeight &&
        spaceAbove > spaceBelow
          ? "top"
          : "bottom";
    }

    const available = nextSide === "bottom" ? spaceBelow : spaceAbove;
    const nextMaxHeight = available > 0 ? Math.floor(available) : undefined;

    setResolvedSide(nextSide);
    setClampedMaxHeight(nextMaxHeight);
    onResolvedPlacementChangeRef.current?.(nextSide);
  }, [placement, triggerRef]);

  useLayoutEffect(() => {
    if (!open || !placement) return;
    recomputePlacement();

    const handleReposition = () => recomputePlacement();
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [open, placement, recomputePlacement]);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      dismissedExternallyRef.current = false;
      return;
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      const shouldRestore = !dismissedExternallyRef.current;
      dismissedExternallyRef.current = false;
      if (shouldRestore) {
        const trigger = triggerRef.current;
        if (trigger && trigger.isConnected && !trigger.closest("[inert]")) {
          trigger.focus();
        }
      }
    }
  }, [open, triggerRef]);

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
      dismissedExternallyRef.current = false;
      onCloseRef.current();
    };

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (panel.contains(target)) return;
      if (triggerRef.current && triggerRef.current.contains(target)) return;
      dismissedExternallyRef.current = true;
      onCloseRef.current();
    };

    const handleFocusOut = (event: FocusEvent) => {
      const nextTarget = event.relatedTarget as Node | null;
      if (!nextTarget) return;
      if (panel.contains(nextTarget)) return;
      if (triggerRef.current && triggerRef.current.contains(nextTarget)) return;
      dismissedExternallyRef.current = true;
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

  const placementClassName = placement
    ? resolvedSide === "top"
      ? "bottom-full mb-2 overflow-y-auto"
      : "top-full mt-2 overflow-y-auto"
    : undefined;

  return (
    <div
      ref={panelRef}
      id={id}
      role="dialog"
      aria-label={ariaLabel}
      aria-labelledby={labelledBy}
      data-placement={placement ? resolvedSide : undefined}
      tabIndex={-1}
      style={
        placement && clampedMaxHeight !== undefined
          ? { maxHeight: `${clampedMaxHeight}px` }
          : undefined
      }
      className={cn("ui-popover-dialog", placementClassName, className)}
    >
      {children}
    </div>
  );
}
