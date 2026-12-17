import { type RefObject, useCallback, useEffect, useRef } from "react";

function focusIfConnected(element: HTMLElement | null | undefined): boolean {
  if (!element || !element.isConnected) return false;
  if (element.closest("[inert]")) return false;
  element.focus();
  return true;
}

export function focusNextOrFallback(
  elements: Array<HTMLElement | null | undefined>,
  removedIndex: number,
  fallback?: HTMLElement | null | Array<HTMLElement | null | undefined>
): boolean {
  const connected = elements.filter((el): el is HTMLElement =>
    Boolean(el && el.isConnected && !el.closest("[inert]"))
  );

  if (connected.length > 0) {
    const clampedIndex = Math.max(
      0,
      Math.min(removedIndex, connected.length - 1)
    );
    return focusIfConnected(connected[clampedIndex]);
  }

  if (Array.isArray(fallback)) {
    for (const candidate of fallback) {
      if (focusIfConnected(candidate)) return true;
    }
    return false;
  }

  return focusIfConnected(fallback);
}

export function useFocusRestoration() {
  const rafRef = useRef<number | null>(null);

  const cancelPendingFocus = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cancelPendingFocus();
    };
  }, [cancelPendingFocus]);

  const scheduleFocus = useCallback(
    (
      target:
        | RefObject<HTMLElement | null>
        | (() => HTMLElement | null | undefined)
        | HTMLElement
        | null
        | undefined
    ) => {
      cancelPendingFocus();
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const el =
          typeof target === "function"
            ? target()
            : target && "current" in target
              ? target.current
              : target;
        focusIfConnected(el);
      });
    },
    [cancelPendingFocus]
  );

  const scheduleListFocus = useCallback(
    (
      getElements: () => Array<HTMLElement | null | undefined>,
      removedIndex: number,
      getFallback?: () =>
        HTMLElement | null | undefined | Array<HTMLElement | null | undefined>
    ) => {
      cancelPendingFocus();
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        focusNextOrFallback(getElements(), removedIndex, getFallback?.());
      });
    },
    [cancelPendingFocus]
  );

  return {
    scheduleFocus,
    restoreFocus: scheduleFocus,
    scheduleListFocus,
    cancelPendingFocus,
  };
}
