import { type ReactNode, Suspense } from "react";

import { LoadingFallback } from "@/components/ui/loading-fallback";

export interface LazyDisclosurePanelProps {
  panelId: string;
  loadingMessage?: string | undefined;
  className?: string | undefined;
  fallbackClassName?: string | undefined;
  children: ReactNode;
}

const DEFAULT_FALLBACK_CLASSNAME =
  "rounded-lg border border-border/50 bg-secondary/20 px-3 py-2 text-[11px] text-muted-foreground";

export function LazyDisclosurePanel({
  panelId,
  loadingMessage = "Loading...",
  className,
  fallbackClassName = DEFAULT_FALLBACK_CLASSNAME,
  children,
}: LazyDisclosurePanelProps) {
  return (
    <div id={panelId} className={className}>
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
    </div>
  );
}
