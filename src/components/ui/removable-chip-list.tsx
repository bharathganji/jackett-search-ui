import { type ReactNode, type RefObject, useRef } from "react";

import { X } from "lucide-react";

import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import { cn } from "@/lib/utils";

export interface RemovableChipListProps {
  items: readonly string[];
  onRemove: (item: string, index: number) => void;
  fallbackRef?: RefObject<HTMLElement | null> | undefined;
  readOnly?: boolean | undefined;
  emptyText?: string | undefined;
  emptyClassName?: string | undefined;
  listClassName?: string | undefined;
  chipClassName?: string | undefined;
  removeButtonClassName?: string | undefined;
  getRemoveAriaLabel: (item: string) => string;
  renderLabel?: ((item: string) => ReactNode) | undefined;
}

export function RemovableChipList({
  items,
  onRemove,
  fallbackRef,
  readOnly = false,
  emptyText,
  emptyClassName = "text-[11px] text-muted-foreground",
  listClassName = "flex flex-wrap gap-1",
  chipClassName,
  removeButtonClassName = "hover:text-destructive rounded-full",
  getRemoveAriaLabel,
  renderLabel,
}: RemovableChipListProps) {
  const removeBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const { scheduleListFocus } = useFocusRestoration();

  removeBtnRefs.current.length = items.length;

  const handleRemove = (item: string, index: number) => {
    onRemove(item, index);
    scheduleListFocus(
      () => removeBtnRefs.current,
      index,
      () => fallbackRef?.current
    );
  };

  if (items.length === 0) {
    return emptyText ? <p className={emptyClassName}>{emptyText}</p> : null;
  }

  return (
    <div className={listClassName}>
      {items.map((item, index) => (
        <span
          key={item}
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-mono font-semibold",
            chipClassName
          )}
        >
          <span>{renderLabel ? renderLabel(item) : item}</span>
          {!readOnly && (
            <button
              ref={(el) => {
                removeBtnRefs.current[index] = el;
              }}
              type="button"
              aria-label={getRemoveAriaLabel(item)}
              onClick={() => handleRemove(item, index)}
              className={cn(
                "target-min-hit inline-flex items-center justify-center min-h-6 min-w-6 rounded-full",
                removeButtonClassName
              )}
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </span>
      ))}
    </div>
  );
}
