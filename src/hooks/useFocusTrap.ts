import { type RefObject, useEffect } from "react";

import { getFocusableElements, isElementHidden } from "@/lib/focusableElements";

export { getFocusableElements };

interface UseFocusTrapOptions {
  active: boolean;
  containerRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null> | undefined;
  isTopmost?: (() => boolean) | undefined;
}

export function useFocusTrap({
  active,
  containerRef,
  initialFocusRef,
  isTopmost,
}: UseFocusTrapOptions): void {
  useEffect(() => {
    if (!active) return;

    const container = containerRef.current;
    if (!container) return;

    const focusInitial = () => {
      const target = initialFocusRef?.current;
      if (target && target.isConnected && !isElementHidden(target)) {
        target.focus();
        return;
      }
      const focusables = getFocusableElements(container);
      if (focusables.length > 0) {
        focusables[0]!.focus();
      } else {
        container.focus();
      }
    };

    focusInitial();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || event.defaultPrevented) return;
      if (isTopmost && !isTopmost()) return;

      const currentContainer = containerRef.current;
      if (!currentContainer) return;

      const activeEl = document.activeElement as HTMLElement | null;
      const modalPortal = currentContainer.closest("[data-modal-portal]");
      const activePopover = activeEl?.closest<HTMLElement>(
        "[data-popover-dialog]"
      );
      if (modalPortal && activePopover && modalPortal.contains(activePopover)) {
        return;
      }

      const focusables = getFocusableElements(currentContainer);
      if (focusables.length === 0) {
        event.preventDefault();
        currentContainer.focus();
        return;
      }

      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;

      if (focusables.length === 1) {
        event.preventDefault();
        first.focus();
        return;
      }

      if (event.shiftKey) {
        if (
          !activeEl ||
          activeEl === first ||
          !currentContainer.contains(activeEl)
        ) {
          event.preventDefault();
          last.focus();
        }
      } else {
        if (
          !activeEl ||
          activeEl === last ||
          !currentContainer.contains(activeEl)
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [active, containerRef, initialFocusRef, isTopmost]);
}
