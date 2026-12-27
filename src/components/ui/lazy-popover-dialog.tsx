import { type ReactNode, Suspense } from "react";

import { LoadingFallback } from "@/components/ui/loading-fallback";
import {
  PopoverDialog,
  type PopoverDialogProps,
} from "@/components/ui/popover-dialog";

export interface LazyPopoverDialogProps extends PopoverDialogProps {
  loadingMessage?: string | undefined;
  fallbackClassName?: string | undefined;
  children: ReactNode;
}

const DEFAULT_FALLBACK_CLASSNAME =
  "py-4 px-3 text-center text-xs text-muted-foreground";

/**
 * Renders `PopoverDialog` synchronously outside `<Suspense>` so opening a
 * lazy-loaded popover immediately creates the `aria-controls` target,
 * `role="dialog"` container, Escape dismissal, and focus handoff.
 */
export function LazyPopoverDialog({
  open,
  keepMounted = false,
  loadingMessage = "Loading...",
  fallbackClassName = DEFAULT_FALLBACK_CLASSNAME,
  children,
  ...dialogProps
}: LazyPopoverDialogProps) {
  return (
    <PopoverDialog open={open} keepMounted={keepMounted} {...dialogProps}>
      {(open || keepMounted) && (
        <Suspense
          fallback={
            <LoadingFallback
              message={loadingMessage}
              className={fallbackClassName}
            />
          }
        >
          {children}
        </Suspense>
      )}
    </PopoverDialog>
  );
}
