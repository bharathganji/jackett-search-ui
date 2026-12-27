import { useCallback, useEffect, useId, useRef, useState } from "react";

import { ArrowDown, ArrowUp, ChevronDown } from "lucide-react";

import { useDismissibleLayer } from "@/hooks/useDismissibleLayer";
import { type MenuNavKey, getNextMenuIndex } from "@/lib/menuNavigation";

import { Button } from "./button";
import { Card } from "./card";

export interface SortOption {
  key: string;
  label: string;
  direction?: "asc" | "desc";
}

interface MobileSortModalProps {
  currentSort: string;
  currentDirection: "asc" | "desc";
  onSort: (field: string, direction: "asc" | "desc") => void;
  options: SortOption[];
}

export function MobileSortModal({
  currentSort,
  currentDirection,
  onSort,
  options,
}: MobileSortModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const menuId = useId();
  const headingId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pendingFocusIndexRef = useRef<number | null>(null);

  const currentOption = options.find((opt) => opt.key === currentSort);
  const sortLabel = currentOption
    ? `${currentOption.label} (${currentDirection === "asc" ? "↑" : "↓"})`
    : "Sort By";

  useEffect(() => {
    if (!isOpen || options.length === 0) return;

    const selectedIdx = options.findIndex((opt) => opt.key === currentSort);
    const targetIdx =
      pendingFocusIndexRef.current !== null
        ? pendingFocusIndexRef.current
        : selectedIdx >= 0
          ? selectedIdx
          : 0;
    pendingFocusIndexRef.current = null;

    const clampedIdx = Math.max(0, Math.min(targetIdx, options.length - 1));
    setFocusedIndex(clampedIdx);
    itemRefs.current[clampedIdx]?.focus();
  }, [isOpen, currentSort, options]);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    triggerRef.current?.focus();
  }, []);

  useDismissibleLayer(isOpen, handleClose);

  const handleSort = (key: string) => {
    if (key === currentSort) {
      // Toggle direction for same field
      onSort(key, currentDirection === "asc" ? "desc" : "asc");
    } else {
      // Default to desc for new field
      onSort(key, "desc");
    }
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (options.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      e.stopPropagation();
      pendingFocusIndexRef.current = 0;
      setIsOpen(true);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      e.stopPropagation();
      pendingFocusIndexRef.current = options.length - 1;
      setIsOpen(true);
    }
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      handleClose();
      return;
    }

    if (e.key === "Tab") {
      setIsOpen(false);
      return;
    }

    if (
      e.key === "ArrowDown" ||
      e.key === "ArrowUp" ||
      e.key === "Home" ||
      e.key === "End"
    ) {
      if (options.length === 0) return;
      e.preventDefault();
      e.stopPropagation();
      const nextIdx = getNextMenuIndex(
        focusedIndex,
        e.key as MenuNavKey,
        options.length
      );
      if (nextIdx >= 0) {
        setFocusedIndex(nextIdx);
        itemRefs.current[nextIdx]?.focus();
      }
    }
  };

  return (
    <div className="relative">
      <Button
        ref={triggerRef}
        type="button"
        variant="outline"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
        className="flex items-center gap-2 min-w-[120px] justify-between"
      >
        <span className="text-sm truncate">{sortLabel}</span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </Button>

      {isOpen && (
        <>
          {/* Backdrop */}
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-black/20 z-40"
            onClick={() => {
              setIsOpen(false);
              triggerRef.current?.focus();
            }}
          />

          {/* Menu */}
          <Card className="absolute top-full left-0 right-0 mt-1 z-50 shadow-lg border bg-background">
            <div className="p-2">
              <div
                id={headingId}
                className="text-xs font-medium text-muted-foreground mb-2 px-2"
              >
                Sort By
              </div>
              <div
                id={menuId}
                role="menu"
                aria-labelledby={headingId}
                onKeyDown={handleMenuKeyDown}
              >
                {options.map((option, index) => {
                  const isSelected = option.key === currentSort;

                  return (
                    <Button
                      key={option.key}
                      ref={(el) => {
                        itemRefs.current[index] = el;
                      }}
                      type="button"
                      role="menuitemradio"
                      aria-checked={isSelected}
                      tabIndex={focusedIndex === index ? 0 : -1}
                      variant={isSelected ? "secondary" : "ghost"}
                      className={`w-full justify-between text-left h-10 px-3 mb-1 last:mb-0 rounded-md transition-all ${
                        isSelected
                          ? "bg-primary/10 hover:bg-primary/20"
                          : "hover:bg-muted"
                      }`}
                      onClick={() => handleSort(option.key)}
                    >
                      <span
                        className={`text-sm ${isSelected ? "font-bold text-primary" : "text-foreground"}`}
                      >
                        {option.label}
                        {isSelected && (
                          <span className="sr-only">
                            {currentDirection === "asc"
                              ? ", ascending"
                              : ", descending"}
                          </span>
                        )}
                      </span>
                      {isSelected &&
                        (currentDirection === "asc" ? (
                          <ArrowUp
                            className="h-4 w-4 text-primary"
                            aria-hidden="true"
                          />
                        ) : (
                          <ArrowDown
                            className="h-4 w-4 text-primary"
                            aria-hidden="true"
                          />
                        ))}
                    </Button>
                  );
                })}
              </div>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
