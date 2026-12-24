import { Suspense, lazy, useId, useRef, useState } from "react";

import { SlidersHorizontal } from "lucide-react";

import { LiveStatusRegion } from "@/components/ui/live-status-region";
import { PopoverDialog } from "@/components/ui/popover-dialog";
import { PopoverTriggerButton } from "@/components/ui/popover-trigger";
import type { StructuredFacetFilters } from "@/types/search";

const loadCustomRangePopoverForm = () =>
  import("./CustomRangePopoverForm").then((m) => ({
    default: m.CustomRangePopoverForm,
  }));

const CustomRangePopoverForm = lazy(loadCustomRangePopoverForm);

interface CustomRangePopoverProps {
  facets: StructuredFacetFilters;
  onFacetsChange: (
    updater:
      | StructuredFacetFilters
      | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
  ) => void;
}

export function CustomRangePopover({
  facets,
  onFacetsChange,
}: CustomRangePopoverProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();

  const hasCustomSize =
    (facets.minGB !== null && facets.minGB !== undefined) ||
    (facets.maxGB !== null && facets.maxGB !== undefined);

  const label = hasCustomSize
    ? `Size: ${facets.minGB ?? 0}–${facets.maxGB ?? "∞"} GB`
    : "Custom range";

  const handlePrefetch = () => {
    void loadCustomRangePopoverForm();
  };

  return (
    <div className="relative shrink-0">
      <PopoverTriggerButton
        ref={triggerRef}
        open={open}
        controlsId={popoverId}
        variant={hasCustomSize ? "default" : "outline"}
        size="sm"
        onMouseEnter={handlePrefetch}
        onFocus={handlePrefetch}
        onClick={() => setOpen((prev) => !prev)}
        className={`h-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
          hasCustomSize
            ? "bg-primary text-primary-foreground border-primary shadow-xs"
            : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
        }`}
      >
        <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
        <span>{label}</span>
      </PopoverTriggerButton>

      <PopoverDialog
        open={open}
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
        id={popoverId}
        placement="auto"
        ariaLabel="Custom size and seeder ranges"
        className="w-72 max-w-[calc(100vw-1.5rem)] rounded-xl border border-border bg-background p-3.5 shadow-xl z-40"
      >
        {open && (
          <Suspense
            fallback={
              <LiveStatusRegion
                ariaBusy
                className="py-2 text-center text-xs text-muted-foreground"
              >
                Loading custom range...
              </LiveStatusRegion>
            }
          >
            <CustomRangePopoverForm
              facets={facets}
              onFacetsChange={onFacetsChange}
              onClose={() => setOpen(false)}
            />
          </Suspense>
        )}
      </PopoverDialog>
    </div>
  );
}
