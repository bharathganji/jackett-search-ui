import { type ReactNode, type RefObject, useId } from "react";

import { AlertTriangle, Info, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  type PopoverAlign,
  PopoverDialog,
  type PopoverPlacement,
} from "@/components/ui/popover-dialog";
import { cn } from "@/lib/utils";

export interface StatusDisclosureAction {
  label: string;
  onClick: () => void;
  icon?: ReactNode | undefined;
}

export interface StatusDisclosurePopoverProps {
  open: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLElement | null>;
  id?: string | undefined;
  title: string;
  description: string;
  tone?: "default" | "destructive" | undefined;
  action?: StatusDisclosureAction | undefined;
  placement?: PopoverPlacement | undefined;
  align?: PopoverAlign | undefined;
  className?: string | undefined;
}

export function StatusDisclosurePopover({
  open,
  onClose,
  triggerRef,
  id,
  title,
  description,
  tone = "default",
  action,
  placement = "auto",
  align = "left",
  className,
}: StatusDisclosurePopoverProps) {
  const headingId = useId();
  const isDestructive = tone === "destructive";

  return (
    <PopoverDialog
      open={open}
      onClose={onClose}
      triggerRef={triggerRef}
      id={id}
      labelledBy={headingId}
      placement={placement}
      align={align}
      className={cn(
        "w-72 max-w-[calc(100vw-1.5rem)] rounded-xl border bg-background p-3 shadow-xl z-40 space-y-2.5 animate-in fade-in duration-150",
        isDestructive ? "border-control-border-destructive" : "border-border",
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {isDestructive ? (
            <AlertTriangle
              className="h-3.5 w-3.5 shrink-0 text-destructive"
              aria-hidden="true"
            />
          ) : (
            <Info
              className="h-3.5 w-3.5 shrink-0 text-primary"
              aria-hidden="true"
            />
          )}
          <h3
            id={headingId}
            className="text-xs font-bold text-foreground truncate"
          >
            {title}
          </h3>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="minIcon"
          onClick={onClose}
          aria-label="Close status details"
          className="h-6 w-6 rounded-full text-muted-foreground hover:text-foreground shrink-0"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground break-words">
        {description}
      </p>

      {action && (
        <div className="flex justify-end pt-0.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={action.onClick}
            className={cn(
              "h-7 px-2.5 text-[11px] font-semibold rounded-full gap-1.5",
              isDestructive
                ? "border-control-border-destructive text-destructive hover:bg-destructive/10"
                : "border-control-border"
            )}
          >
            {action.icon}
            <span>{action.label}</span>
          </Button>
        </div>
      )}
    </PopoverDialog>
  );
}
