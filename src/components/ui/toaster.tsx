import { useSyncExternalStore } from "react";

import { dismissToast, getToastsSnapshot, subscribeToasts } from "@/lib/toast";

export function Toaster() {
  const toasts = useSyncExternalStore(
    subscribeToasts,
    getToastsSnapshot,
    getToastsSnapshot
  );

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2"
    >
      {toasts.map((item) => {
        const isError = item.type === "error";
        const isSuccess = item.type === "success";
        return (
          <div
            key={item.id}
            role={isError ? "alert" : "status"}
            className={`pointer-events-auto flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm shadow-lg transition-all ${
              isError
                ? "border-destructive/40 bg-background text-destructive"
                : isSuccess
                  ? "border-emerald-500/40 bg-background text-foreground"
                  : "border-border bg-background text-foreground"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full ${
                isError
                  ? "bg-destructive"
                  : isSuccess
                    ? "bg-emerald-500"
                    : "bg-primary"
              }`}
            />
            <span className="flex-1 font-medium leading-snug">
              {item.message}
            </span>
            <button
              type="button"
              onClick={() => dismissToast(item.id)}
              aria-label="Dismiss notification"
              className="ml-1 shrink-0 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span aria-hidden="true" className="block text-xs leading-none">
                ✕
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
