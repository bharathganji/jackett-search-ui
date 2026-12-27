import { type RefObject, lazy, useEffect, useRef, useState } from "react";

import { ChevronDown, Tag } from "lucide-react";

import { LazyPopoverDialog } from "@/components/ui/lazy-popover-dialog";
import { PopoverTriggerButton } from "@/components/ui/popover-trigger";
import type { Indexer } from "@/types/indexer";

const DESKTOP_BREAKPOINT_PX = 640;
const DESKTOP_BREAKPOINT_QUERY = `(min-width: ${DESKTOP_BREAKPOINT_PX}px)`;
const COARSE_POINTER_QUERY = "(pointer: coarse)";

function getIsDesktopViewport(): boolean {
  if (typeof window === "undefined") return true;
  if (typeof window.matchMedia === "function") {
    return window.matchMedia(DESKTOP_BREAKPOINT_QUERY).matches;
  }
  return window.innerWidth >= DESKTOP_BREAKPOINT_PX;
}

function getIsTouchLikeDevice(isDesktopViewport: boolean): boolean {
  if (typeof window === "undefined") return false;
  if (
    typeof window.matchMedia === "function" &&
    window.matchMedia(COARSE_POINTER_QUERY).matches
  ) {
    return true;
  }
  return (
    !isDesktopViewport &&
    typeof navigator !== "undefined" &&
    navigator.maxTouchPoints > 0
  );
}

const loadCategoryFilterPopoverBody = () =>
  import("./CategoryFilterPopoverBody").then((m) => ({
    default: m.CategoryFilterPopoverBody,
  }));
const CategoryFilterPopoverBody = lazy(loadCategoryFilterPopoverBody);

interface CategoryFilterPopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  popoverId: string;
  triggerRef: RefObject<HTMLButtonElement | null>;
  selectedCategories: number[];
  onToggleCategory: (catId: number) => void;
  onClearFromPopover: (
    filterInputRef: RefObject<HTMLInputElement | null>
  ) => void;
  indexers?: Indexer[] | undefined;
}

export function CategoryFilterPopover({
  open,
  onOpenChange,
  popoverId,
  triggerRef,
  selectedCategories,
  onToggleCategory,
  onClearFromPopover,
  indexers,
}: CategoryFilterPopoverProps) {
  const catFilterInputRef = useRef<HTMLInputElement | null>(null);
  const [isDesktopViewport, setIsDesktopViewport] =
    useState<boolean>(getIsDesktopViewport);
  const [isTouchLikeDevice, setIsTouchLikeDevice] = useState<boolean>(() =>
    getIsTouchLikeDevice(getIsDesktopViewport())
  );

  useEffect(() => {
    if (typeof window === "undefined") return;

    const updateViewportAndPointer = () => {
      const desktop = getIsDesktopViewport();
      setIsDesktopViewport(desktop);
      setIsTouchLikeDevice(getIsTouchLikeDevice(desktop));
    };

    updateViewportAndPointer();

    if (typeof window.matchMedia === "function") {
      const desktopMq = window.matchMedia(DESKTOP_BREAKPOINT_QUERY);
      const pointerMq = window.matchMedia(COARSE_POINTER_QUERY);
      const addListener = (mq: MediaQueryList) => {
        if (typeof mq.addEventListener === "function") {
          mq.addEventListener("change", updateViewportAndPointer);
          return () =>
            mq.removeEventListener("change", updateViewportAndPointer);
        }
        return () => {};
      };
      const removeDesktop = addListener(desktopMq);
      const removePointer = addListener(pointerMq);
      return () => {
        removeDesktop();
        removePointer();
      };
    }

    window.addEventListener("resize", updateViewportAndPointer);
    return () => {
      window.removeEventListener("resize", updateViewportAndPointer);
    };
  }, []);

  const categoryButtonLabel =
    selectedCategories.length === 0
      ? "All Categories"
      : selectedCategories.length === 1
        ? `Category ${selectedCategories[0]}`
        : `${selectedCategories.length} Categories`;

  return (
    <div className="relative sm:w-auto w-full">
      <PopoverTriggerButton
        ref={triggerRef}
        open={open}
        controlsId={popoverId}
        variant="outline"
        onClick={() => onOpenChange(!open)}
        onMouseEnter={() => void loadCategoryFilterPopoverBody()}
        onFocus={() => void loadCategoryFilterPopoverBody()}
        className={`flex items-center justify-between gap-2 w-full sm:w-auto h-14 pl-4 pr-3.5 rounded-full border bg-background/80 text-sm font-semibold text-foreground shadow-sm transition-all cursor-pointer ${
          selectedCategories.length > 0
            ? "border-control-border-primary bg-primary/5"
            : "border-control-border"
        }`}
      >
        <span className="relative flex items-center gap-2 truncate">
          <Tag
            className="h-4 w-4 text-muted-foreground shrink-0"
            aria-hidden="true"
          />
          <span className="truncate max-w-[160px]">{categoryButtonLabel}</span>
          <span className="sr-only"> search categories</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 text-muted-foreground shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </PopoverTriggerButton>

      <LazyPopoverDialog
        open={open}
        onClose={() => onOpenChange(false)}
        triggerRef={triggerRef}
        initialFocus={isTouchLikeDevice ? "panel" : "auto"}
        initialFocusRef={isTouchLikeDevice ? undefined : catFilterInputRef}
        id={popoverId}
        placement="auto"
        align={isDesktopViewport ? "right" : "stretch"}
        ariaLabel="Select Torznab categories"
        loadingMessage="Loading categories..."
        className="flex flex-col overflow-hidden w-full sm:w-80 rounded-2xl border border-border bg-background shadow-2xl z-40 p-3 space-y-2.5 animate-in fade-in zoom-in-95 duration-150"
      >
        <CategoryFilterPopoverBody
          selectedCategories={selectedCategories}
          onToggleCategory={onToggleCategory}
          onClearFromPopover={onClearFromPopover}
          catFilterInputRef={catFilterInputRef}
          indexers={indexers}
        />
      </LazyPopoverDialog>
    </div>
  );
}
