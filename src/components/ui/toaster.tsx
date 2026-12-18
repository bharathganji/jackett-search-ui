import { useEffect, useRef, useSyncExternalStore } from "react";

import {
  focusNextOrFallback,
  useFocusRestoration,
} from "@/hooks/useFocusRestoration";
import {
  dismissToast,
  getToastsSnapshot,
  pauseToast,
  resumeToast,
  subscribeToasts,
} from "@/lib/toast";

import { Button } from "./button";

export function Toaster() {
  const toasts = useSyncExternalStore(
    subscribeToasts,
    getToastsSnapshot,
    getToastsSnapshot
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const dismissBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const lastOutsideFocusRef = useRef<HTMLElement | null>(null);
  const hoveredIdsRef = useRef<Set<number>>(new Set());
  const focusedIdsRef = useRef<Set<number>>(new Set());
  const { scheduleListFocus } = useFocusRestoration();

  dismissBtnRefs.current.length = toasts.length;

  useEffect(() => {
    if (typeof document === "undefined") return;
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (containerRef.current && containerRef.current.contains(target)) {
        return;
      }
      lastOutsideFocusRef.current = target;
    };
    document.addEventListener("focusin", handleFocusIn, true);
    return () => {
      document.removeEventListener("focusin", handleFocusIn, true);
    };
  }, []);

  const handleDismiss = (
    id: number,
    index: number,
    toastEl: HTMLElement | null
  ) => {
    hoveredIdsRef.current.delete(id);
    focusedIdsRef.current.delete(id);

    const activeEl =
      typeof document !== "undefined" ? document.activeElement : null;
    const wasFocusedInsideToast = Boolean(
      toastEl && activeEl && toastEl.contains(activeEl)
    );

    const remainingButtons = dismissBtnRefs.current.filter(
      (_, i) => i !== index
    );
    dismissToast(id);

    if (wasFocusedInsideToast) {
      if (
        !focusNextOrFallback(
          remainingButtons,
          index,
          lastOutsideFocusRef.current
        )
      ) {
        scheduleListFocus(
          () => dismissBtnRefs.current,
          index,
          () => lastOutsideFocusRef.current
        );
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2"
    >
      {toasts.map((item, index) => {
        const isError = item.type === "error";
        const isSuccess = item.type === "success";
        return (
          <div
            key={item.id}
            onMouseEnter={() => {
              hoveredIdsRef.current.add(item.id);
              pauseToast(item.id);
            }}
            onMouseLeave={() => {
              hoveredIdsRef.current.delete(item.id);
              if (!focusedIdsRef.current.has(item.id)) {
                resumeToast(item.id);
              }
            }}
            onFocusCapture={() => {
              focusedIdsRef.current.add(item.id);
              pauseToast(item.id);
            }}
            onBlurCapture={(e) => {
              const nextFocused = e.relatedTarget as Node | null;
              if (e.currentTarget.contains(nextFocused)) {
                return;
              }
              focusedIdsRef.current.delete(item.id);
              if (!hoveredIdsRef.current.has(item.id)) {
                resumeToast(item.id);
              }
            }}
            className={`pointer-events-auto flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm shadow-lg transition-all ${
              isError
                ? "border-destructive/40 bg-background text-destructive"
                : isSuccess
                  ? "border-badge-success-soft-border bg-background text-foreground"
                  : "border-border bg-background text-foreground"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full ${
                isError
                  ? "bg-destructive"
                  : isSuccess
                    ? "bg-badge-success"
                    : "bg-primary"
              }`}
            />
            <span className="flex-1 font-medium leading-snug">
              {item.message}
            </span>
            {item.action && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={(e) => {
                  item.action?.onClick();
                  handleDismiss(item.id, index, e.currentTarget.closest("div"));
                }}
                className="h-7 px-2.5 text-xs font-semibold shrink-0 rounded-full"
              >
                {item.action.label}
              </Button>
            )}
            <Button
              ref={(el) => {
                dismissBtnRefs.current[index] = el;
              }}
              type="button"
              variant="ghost"
              size="minIcon"
              onClick={(e) =>
                handleDismiss(item.id, index, e.currentTarget.parentElement)
              }
              aria-label="Dismiss notification"
              className="ml-1 shrink-0 text-muted-foreground hover:text-foreground"
            >
              <span aria-hidden="true" className="block text-xs leading-none">
                ✕
              </span>
            </Button>
          </div>
        );
      })}
    </div>
  );
}
