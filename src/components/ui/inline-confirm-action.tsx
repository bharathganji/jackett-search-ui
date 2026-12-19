import { type ReactNode, type RefObject, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import { cn } from "@/lib/utils";

export interface InlineConfirmActionProps {
  triggerLabel: ReactNode;
  confirmLabel: ReactNode;
  cancelLabel?: ReactNode | undefined;
  onConfirm: () => void;
  confirmFallbackRef?: RefObject<HTMLElement | null> | undefined;
  triggerClassName?: string | undefined;
  confirmClassName?: string | undefined;
  cancelClassName?: string | undefined;
  containerClassName?: string | undefined;
}

export function InlineConfirmAction({
  triggerLabel,
  confirmLabel,
  cancelLabel = "Cancel",
  onConfirm,
  confirmFallbackRef,
  triggerClassName,
  confirmClassName,
  cancelClassName,
  containerClassName,
}: InlineConfirmActionProps) {
  const [confirming, setConfirming] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const { scheduleFocus } = useFocusRestoration();

  const handleOpen = () => {
    setConfirming(true);
    scheduleFocus(cancelRef);
  };

  const handleCancel = () => {
    setConfirming(false);
    scheduleFocus(triggerRef);
  };

  const handleConfirm = () => {
    setConfirming(false);
    onConfirm();
    requestAnimationFrame(() => {
      const target = confirmFallbackRef?.current ?? triggerRef.current;
      if (target && target.isConnected && !target.closest("[inert]")) {
        target.focus();
      }
    });
  };

  if (confirming) {
    return (
      <div className={cn("flex items-center gap-1.5", containerClassName)}>
        <Button
          type="button"
          variant="destructive"
          size="sm"
          onClick={handleConfirm}
          className={cn("h-7 px-2.5 text-xs rounded-full", confirmClassName)}
        >
          {confirmLabel}
        </Button>
        <Button
          ref={cancelRef}
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleCancel}
          className={cn("h-7 px-2 text-xs rounded-full", cancelClassName)}
        >
          {cancelLabel}
        </Button>
      </div>
    );
  }

  return (
    <Button
      ref={triggerRef}
      type="button"
      variant="ghost"
      size="sm"
      onClick={handleOpen}
      className={cn(
        "h-7 px-2.5 text-xs rounded-full text-muted-foreground hover:text-destructive gap-1",
        triggerClassName
      )}
    >
      {triggerLabel}
    </Button>
  );
}
