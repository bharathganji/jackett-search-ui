import { memo } from "react";

import { EyeOff, X } from "lucide-react";

import { Button } from "@/components/ui/button";

interface IncognitoBannerProps {
  onExit: () => void;
}

export const IncognitoBanner = memo(function IncognitoBanner({
  onExit,
}: IncognitoBannerProps) {
  return (
    <div
      role="region"
      aria-label="Incognito mode active"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/50 bg-card px-3.5 py-2.5 text-foreground shadow-sm animate-fadeIn"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className="p-1.5 rounded-lg bg-primary/10 text-primary shrink-0"
          aria-hidden="true"
        >
          <EyeOff className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-semibold text-foreground leading-tight">
            Incognito mode active
          </p>
          <p className="text-[11px] sm:text-xs text-muted-foreground leading-snug">
            Recent searches, URL history, and search cache are paused. Exiting
            clears active search state.
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onExit}
        className="h-8 px-3 rounded-full border-control-border bg-background hover:bg-primary/5 hover:border-control-border-primary gap-1.5 text-xs font-semibold shrink-0"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Exit Incognito</span>
      </Button>
    </div>
  );
});
