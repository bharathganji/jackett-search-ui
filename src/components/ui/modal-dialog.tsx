import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";

import { createPortal } from "react-dom";

import { useFocusTrap } from "@/hooks/useFocusTrap";
import {
  isTopmostModal,
  registerModal,
  unregisterModal,
} from "@/lib/modalStack";
import { cn } from "@/lib/utils";

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  describedBy?: string | undefined;
  initialFocusRef?: RefObject<HTMLElement | null> | undefined;
  restoreFocusTo?:
    RefObject<HTMLElement | null> | HTMLElement | null | undefined;
  containerClassName?: string | undefined;
  backdropClassName?: string | undefined;
  panelClassName?: string | undefined;
  children: ReactNode;
}

export function ModalDialog({
  open,
  onClose,
  labelledBy,
  describedBy,
  initialFocusRef,
  restoreFocusTo,
  containerClassName,
  backdropClassName,
  panelClassName,
  children,
}: ModalDialogProps) {
  const portalRef = useRef<HTMLDivElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const modalIdRef = useRef<symbol | null>(null);
  const restoreFocusToRef = useRef(restoreFocusTo);
  restoreFocusToRef.current = restoreFocusTo;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const isTopmost = useCallback(() => {
    return modalIdRef.current !== null && isTopmostModal(modalIdRef.current);
  }, []);

  useLayoutEffect(() => {
    if (!open) return;

    const portalEl = portalRef.current;
    if (!portalEl) return;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const id = registerModal(portalEl);
    modalIdRef.current = id;

    return () => {
      unregisterModal(id);
      modalIdRef.current = null;

      const rawTarget = restoreFocusToRef.current;
      const explicitTarget =
        rawTarget && "current" in rawTarget ? rawTarget.current : rawTarget;
      if (
        explicitTarget &&
        explicitTarget.isConnected &&
        !explicitTarget.closest("[inert]")
      ) {
        explicitTarget.focus();
      } else if (
        previouslyFocused &&
        previouslyFocused.isConnected &&
        previouslyFocused !== document.body &&
        !previouslyFocused.closest("[inert]")
      ) {
        previouslyFocused.focus();
      }
    };
  }, [open]);

  useFocusTrap({
    active: open,
    containerRef: dialogRef,
    initialFocusRef,
    isTopmost,
  });

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (!isTopmost()) return;
      event.preventDefault();
      event.stopPropagation();
      onCloseRef.current();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, isTopmost]);

  if (!open || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      ref={portalRef}
      data-modal-portal
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center p-4",
        containerClassName
      )}
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cn(
          "fixed inset-0 bg-black/50 backdrop-blur-sm",
          backdropClassName
        )}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        className={cn("relative z-10 focus:outline-none", panelClassName)}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}
