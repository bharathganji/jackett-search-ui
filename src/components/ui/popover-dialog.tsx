import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import { createPortal } from "react-dom";

import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import { getFocusableElements } from "@/lib/focusableElements";
import {
  type FixedCoordinates,
  type PopoverAlign,
  type PopoverPlacement,
  type ResolvedPopoverSide,
  VIEWPORT_MARGIN_PX,
  computePopoverPlacement,
} from "@/lib/popoverPlacement";
import { cn } from "@/lib/utils";

export type { PopoverAlign, PopoverPlacement, ResolvedPopoverSide };
export type ResolvedPopoverPlacement = ResolvedPopoverSide;

export interface PopoverDialogProps {
  open: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null> | undefined;
  initialFocus?: "auto" | "panel" | undefined;
  id?: string | undefined;
  ariaLabel?: string | undefined;
  labelledBy?: string | undefined;
  className?: string | undefined;
  placement?: PopoverPlacement | undefined;
  align?: PopoverAlign | undefined;
  keepMounted?: boolean | undefined;
  onResolvedPlacementChange?: ((side: ResolvedPopoverSide) => void) | undefined;
  children: ReactNode;
}

export function PopoverDialog({
  open,
  onClose,
  triggerRef,
  initialFocusRef,
  initialFocus = "auto",
  id,
  ariaLabel,
  labelledBy,
  className,
  placement = "auto",
  align = "left",
  keepMounted = false,
  onResolvedPlacementChange,
  children,
}: PopoverDialogProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const initialFocusModeRef = useRef(initialFocus);
  initialFocusModeRef.current = initialFocus;
  const onResolvedPlacementChangeRef = useRef(onResolvedPlacementChange);
  onResolvedPlacementChangeRef.current = onResolvedPlacementChange;
  const lastReportedSideRef = useRef<ResolvedPopoverSide | null>(null);
  const dismissedExternallyRef = useRef(false);

  const defaultSide: ResolvedPopoverSide =
    placement === "top" ? "top" : "bottom";
  const [resolvedSide, setResolvedSide] =
    useState<ResolvedPopoverSide>(defaultSide);
  const [clampedMaxHeight, setClampedMaxHeight] = useState<number | undefined>(
    undefined
  );
  const [fixedCoords, setFixedCoords] = useState<FixedCoordinates | null>(null);

  const recomputePlacement = useCallback(() => {
    const trigger = triggerRef.current;
    const panel = panelRef.current;
    if (!trigger || !panel || typeof window === "undefined") return;

    const triggerRect = trigger.getBoundingClientRect();
    let panelWidth = panel.offsetWidth;
    let panelHeight = panel.offsetHeight;
    const panelScrollHeight = panel.scrollHeight;
    if (panelWidth === 0 && panelHeight === 0) {
      const fallbackRect = panel.getBoundingClientRect();
      panelWidth = fallbackRect.width;
      panelHeight = fallbackRect.height;
    }

    const viewportWidth = window.visualViewport?.width ?? window.innerWidth;
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;

    const {
      fixedCoords: nextCoords,
      resolvedSide: nextSide,
      clampedMaxHeight: nextMaxHeight,
    } = computePopoverPlacement({
      triggerRect,
      panelWidth,
      panelHeight,
      panelScrollHeight,
      viewportWidth,
      viewportHeight,
      placement,
      align,
    });

    if (nextCoords === null) {
      setFixedCoords(null);
      setResolvedSide(nextSide);
      setClampedMaxHeight(undefined);
      if (lastReportedSideRef.current !== nextSide) {
        lastReportedSideRef.current = nextSide;
        onResolvedPlacementChangeRef.current?.(nextSide);
      }
      return;
    }

    setFixedCoords((prev) =>
      prev &&
      prev.side === nextCoords.side &&
      prev.left === nextCoords.left &&
      prev.top === nextCoords.top &&
      prev.bottom === nextCoords.bottom &&
      prev.width === nextCoords.width
        ? prev
        : nextCoords
    );
    setResolvedSide((prev) => (prev === nextSide ? prev : nextSide));
    setClampedMaxHeight((prev) =>
      prev === nextMaxHeight ? prev : nextMaxHeight
    );
    if (lastReportedSideRef.current !== nextSide) {
      lastReportedSideRef.current = nextSide;
      onResolvedPlacementChangeRef.current?.(nextSide);
    }
  }, [align, placement, triggerRef]);

  useLayoutEffect(() => {
    if (!open) {
      lastReportedSideRef.current = null;
      setFixedCoords(null);
      return;
    }
    recomputePlacement();

    let rafId: number | null = null;
    const scheduleReposition = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        recomputePlacement();
      });
    };

    const handleScroll = (event: Event) => {
      if (
        panelRef.current &&
        event.target instanceof Node &&
        panelRef.current.contains(event.target)
      ) {
        return;
      }
      scheduleReposition();
    };
    window.addEventListener("resize", scheduleReposition);
    window.addEventListener("scroll", handleScroll, {
      capture: true,
      passive: true,
    });
    const visualViewport = window.visualViewport;
    visualViewport?.addEventListener("resize", scheduleReposition);
    visualViewport?.addEventListener("scroll", scheduleReposition, {
      passive: true,
    });

    let observer: ResizeObserver | null = null;
    const panel = panelRef.current;
    if (panel && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(scheduleReposition);
      observer.observe(panel);
    }

    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      window.removeEventListener("resize", scheduleReposition);
      window.removeEventListener("scroll", handleScroll, true);
      visualViewport?.removeEventListener("resize", scheduleReposition);
      visualViewport?.removeEventListener("scroll", scheduleReposition);
      observer?.disconnect();
    };
  }, [open, recomputePlacement]);

  useEffect(() => {
    if (!open) return;
    dismissedExternallyRef.current = false;
    const trigger = triggerRef.current;

    return () => {
      const shouldRestore = !dismissedExternallyRef.current;
      dismissedExternallyRef.current = false;
      if (shouldRestore) {
        if (trigger && trigger.isConnected && !trigger.closest("[inert]")) {
          trigger.focus();
        }
      }
    };
  }, [open, triggerRef]);

  useDismissibleLayer(open, () => {
    dismissedExternallyRef.current = false;
    onCloseRef.current();
  });

  useEffect(() => {
    if (!open) return;

    const panel = panelRef.current;
    if (!panel) return;

    let focusObserver: MutationObserver | null = null;
    if (initialFocusModeRef.current === "panel") {
      panel.focus({ preventScroll: true });
    } else {
      const focusTarget = initialFocusRef?.current;
      if (focusTarget && focusTarget.isConnected) {
        focusTarget.focus();
      } else {
        const focusables = getFocusableElements(panel);
        if (focusables.length > 0) {
          focusables[0]!.focus();
        } else {
          panel.focus();
          if (typeof MutationObserver !== "undefined") {
            focusObserver = new MutationObserver(() => {
              if (document.activeElement !== panel) {
                focusObserver?.disconnect();
                focusObserver = null;
                return;
              }
              const nextTarget =
                initialFocusRef?.current && initialFocusRef.current.isConnected
                  ? initialFocusRef.current
                  : getFocusableElements(panel)[0];
              if (nextTarget) {
                nextTarget.focus();
                focusObserver?.disconnect();
                focusObserver = null;
              }
            });
            focusObserver.observe(panel, { childList: true, subtree: true });
          }
        }
      }
    }

    let pointerDownInside = false;
    let focusOutFrame: number | null = null;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;

      const activeEl = document.activeElement as HTMLElement | null;
      if (!activeEl || !panel.contains(activeEl)) return;

      const focusables = getFocusableElements(panel);
      const isEmpty = focusables.length === 0;
      const isFirst = isEmpty
        ? activeEl === panel
        : activeEl === focusables[0] || activeEl === panel;
      const isLast = isEmpty
        ? activeEl === panel
        : activeEl === focusables[focusables.length - 1];

      if (event.shiftKey && isFirst) {
        event.preventDefault();
        event.stopPropagation();
        dismissedExternallyRef.current = false;
        const trigger = triggerRef.current;
        if (trigger && trigger.isConnected && !trigger.closest("[inert]")) {
          trigger.focus();
        }
        onCloseRef.current();
        return;
      }

      if (!event.shiftKey && isLast) {
        if (isEmpty && panel.querySelector('[aria-busy="true"]') !== null) {
          event.preventDefault();
          return;
        }
        const trigger = triggerRef.current;
        const modalScope =
          trigger?.closest<HTMLElement>("[data-modal-portal]") ?? null;
        const scope = modalScope ?? document.body;
        const scopeFocusables = getFocusableElements(scope).filter(
          (el) => !panel.contains(el)
        );
        const triggerIndex = trigger ? scopeFocusables.indexOf(trigger) : -1;

        let nextEl: HTMLElement | null = null;
        if (triggerIndex !== -1 && triggerIndex + 1 < scopeFocusables.length) {
          nextEl = scopeFocusables[triggerIndex + 1] ?? null;
        } else if (modalScope && scopeFocusables.length > 0) {
          nextEl = scopeFocusables[0] ?? null;
        }

        if (nextEl) {
          event.preventDefault();
          event.stopPropagation();
          dismissedExternallyRef.current = true;
          nextEl.focus();
          onCloseRef.current();
        } else {
          dismissedExternallyRef.current = true;
          onCloseRef.current();
        }
      }
    };

    const handleMouseDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (panel.contains(target)) {
        pointerDownInside = true;
        return;
      }
      pointerDownInside = false;
      if (triggerRef.current && triggerRef.current.contains(target)) return;
      dismissedExternallyRef.current = true;
      onCloseRef.current();
    };

    const handleMouseUp = () => {
      pointerDownInside = false;
    };

    const handleFocusOut = (event: FocusEvent) => {
      const nextTarget = event.relatedTarget as Node | null;
      if (nextTarget) {
        if (panel.contains(nextTarget)) return;
        if (triggerRef.current && triggerRef.current.contains(nextTarget)) {
          return;
        }
        dismissedExternallyRef.current = true;
        onCloseRef.current();
        return;
      }
      if (pointerDownInside) return;
      if (focusOutFrame !== null) {
        cancelAnimationFrame(focusOutFrame);
      }
      focusOutFrame = requestAnimationFrame(() => {
        focusOutFrame = null;
        if (!panel.isConnected) return;
        const activeEl = document.activeElement;
        if (activeEl && panel.contains(activeEl)) return;
        if (
          activeEl &&
          triggerRef.current &&
          triggerRef.current.contains(activeEl)
        ) {
          return;
        }
        dismissedExternallyRef.current = true;
        onCloseRef.current();
      });
    };

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("mouseup", handleMouseUp);
    panel.addEventListener("keydown", handleKeyDown);
    panel.addEventListener("focusout", handleFocusOut);

    return () => {
      focusObserver?.disconnect();
      if (focusOutFrame !== null) {
        cancelAnimationFrame(focusOutFrame);
      }
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("mouseup", handleMouseUp);
      panel.removeEventListener("keydown", handleKeyDown);
      panel.removeEventListener("focusout", handleFocusOut);
    };
  }, [open, initialFocusRef, triggerRef]);

  if ((!open && !keepMounted) || typeof document === "undefined") return null;

  const portalTarget =
    triggerRef.current?.closest<HTMLElement>("[data-modal-portal]") ??
    document.body;

  if (!open) {
    return createPortal(
      <div hidden aria-hidden="true">
        {children}
      </div>,
      portalTarget
    );
  }

  const panelStyle: CSSProperties = {
    position: "fixed",
    right: "auto",
    maxWidth: `calc(100vw - ${VIEWPORT_MARGIN_PX * 2}px)`,
    ...(fixedCoords
      ? {
          left: `${fixedCoords.left}px`,
          top: fixedCoords.top !== undefined ? `${fixedCoords.top}px` : "auto",
          bottom:
            fixedCoords.bottom !== undefined
              ? `${fixedCoords.bottom}px`
              : "auto",
          ...(fixedCoords.width !== undefined
            ? { width: `${fixedCoords.width}px` }
            : {}),
        }
      : {
          left: `${VIEWPORT_MARGIN_PX}px`,
          top: `${VIEWPORT_MARGIN_PX}px`,
          bottom: "auto",
        }),
    ...(clampedMaxHeight !== undefined
      ? { maxHeight: `${clampedMaxHeight}px` }
      : {}),
  };

  return createPortal(
    <div
      ref={panelRef}
      id={id}
      role="dialog"
      data-popover-dialog=""
      aria-label={ariaLabel}
      aria-labelledby={labelledBy}
      data-placement={resolvedSide}
      tabIndex={-1}
      style={panelStyle}
      className={cn("ui-popover-dialog overflow-y-auto", className)}
    >
      {children}
    </div>,
    portalTarget
  );
}
