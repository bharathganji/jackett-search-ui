import { type RefObject, useEffect } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "object",
  "embed",
  "[contenteditable]",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

function isElementHidden(element: HTMLElement): boolean {
  if (element.closest("[hidden], [aria-hidden='true'], [inert]")) {
    return true;
  }

  const checkVisibility = (
    element as HTMLElement & {
      checkVisibility?: (options?: {
        checkOpacity?: boolean;
        checkVisibilityCSS?: boolean;
      }) => boolean;
    }
  ).checkVisibility;

  if (typeof checkVisibility === "function") {
    if (
      !checkVisibility.call(element, {
        checkOpacity: false,
        checkVisibilityCSS: true,
      })
    ) {
      return true;
    }
  } else if (
    typeof window !== "undefined" &&
    typeof window.getComputedStyle === "function"
  ) {
    let current: HTMLElement | null = element;
    while (current) {
      const style = window.getComputedStyle(current);
      if (style.display === "none" || style.visibility === "hidden") {
        return true;
      }
      current = current.parentElement;
    }
  }

  return false;
}

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const candidates = Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
  );
  const visible = candidates.filter((el) => {
    if (el.tabIndex < 0) return false;
    return !isElementHidden(el);
  });

  // Collapse each named radio group (scoped by owning form) to a single tab stop:
  // the checked radio if present, otherwise the first visible enabled radio.
  const radioGroups = new Map<
    HTMLFormElement | null,
    Map<string, HTMLInputElement[]>
  >();

  for (const el of visible) {
    if (
      el instanceof HTMLInputElement &&
      el.type === "radio" &&
      el.name.length > 0
    ) {
      const formKey = el.form ?? null;
      let byName = radioGroups.get(formKey);
      if (!byName) {
        byName = new Map<string, HTMLInputElement[]>();
        radioGroups.set(formKey, byName);
      }
      const group = byName.get(el.name);
      if (group) {
        group.push(el);
      } else {
        byName.set(el.name, [el]);
      }
    }
  }

  if (radioGroups.size === 0) {
    return visible;
  }

  const allowedRadios = new Set<HTMLInputElement>();
  for (const byName of radioGroups.values()) {
    for (const group of byName.values()) {
      const checked = group.find((radio) => radio.checked);
      const chosen = checked ?? group[0];
      if (chosen) {
        allowedRadios.add(chosen);
      }
    }
  }

  return visible.filter((el) => {
    if (
      el instanceof HTMLInputElement &&
      el.type === "radio" &&
      el.name.length > 0
    ) {
      return allowedRadios.has(el);
    }
    return true;
  });
}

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
      if (event.key !== "Tab") return;
      if (isTopmost && !isTopmost()) return;

      const currentContainer = containerRef.current;
      if (!currentContainer) return;

      const activeEl = document.activeElement as HTMLElement | null;
      const modalPortal = currentContainer.closest("[data-modal-portal]");
      const activePopover = activeEl?.closest<HTMLElement>(
        "[data-popover-dialog]"
      );
      if (modalPortal && activePopover && modalPortal.contains(activePopover)) {
        const popoverFocusables = getFocusableElements(activePopover);
        if (popoverFocusables.length > 0) {
          const pFirst = popoverFocusables[0]!;
          const pLast = popoverFocusables[popoverFocusables.length - 1]!;
          if (event.shiftKey && activeEl === pFirst) {
            event.preventDefault();
            pLast.focus();
            return;
          }
          if (!event.shiftKey && activeEl === pLast) {
            event.preventDefault();
            pFirst.focus();
            return;
          }
          return;
        }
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
