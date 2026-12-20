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

export type FocusTargetCandidate =
  RefObject<HTMLElement | null> | HTMLElement | null | undefined;

export type FocusTargetInput =
  | FocusTargetCandidate
  | FocusTargetCandidate[]
  | (() =>
      HTMLElement | null | undefined | Array<HTMLElement | null | undefined>);

function resolveFocusCandidate(
  candidate: FocusTargetCandidate
): HTMLElement | null | undefined {
  if (!candidate) return null;
  if ("current" in candidate) return candidate.current;
  return candidate;
}

export function focusFirstConnected(target: FocusTargetInput): boolean {
  const resolved = typeof target === "function" ? target() : target;
  if (Array.isArray(resolved)) {
    for (const candidate of resolved) {
      if (focusIfConnected(resolveFocusCandidate(candidate))) {
        return true;
      }
    }
    return false;
  }
  return focusIfConnected(resolveFocusCandidate(resolved));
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
    (target: FocusTargetInput) => {
      cancelPendingFocus();
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        focusFirstConnected(target);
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

export function useRestoreFocusOnClose(
  open: boolean,
  target: FocusTargetInput
): void {
  const wasOpenRef = useRef(false);
  const targetRef = useRef(target);
  targetRef.current = target;
  const { scheduleFocus } = useFocusRestoration();

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      return;
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      scheduleFocus(() => {
        const currentTarget = targetRef.current;
        const resolved =
          typeof currentTarget === "function" ? currentTarget() : currentTarget;
        if (Array.isArray(resolved)) {
          return resolved.map((item) => resolveFocusCandidate(item));
        }
        return resolveFocusCandidate(resolved);
      });
    }
  }, [open, scheduleFocus]);
}
