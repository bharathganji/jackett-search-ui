import { type RefObject, useEffect, useMemo, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { PopoverDialog } from "@/components/ui/popover-dialog";
import {
  type DynamicCategoryGroup,
  buildDynamicCategoryGroups,
} from "@/lib/indexerApi";
import { MAX_TORZNAB_CATEGORIES } from "@/lib/torznabCategories";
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

export interface CategoryFilterPopoverBodyProps {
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

export function CategoryFilterPopoverBody({
  open,
  onOpenChange,
  popoverId,
  triggerRef,
  selectedCategories,
  onToggleCategory,
  onClearFromPopover,
  indexers,
}: CategoryFilterPopoverBodyProps) {
  const [catFilter, setCatFilter] = useState("");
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

  const dynamicGroups = useMemo(
    () => buildDynamicCategoryGroups(indexers),
    [indexers]
  );

  const filteredCategoryGroups = useMemo(() => {
    const needle = catFilter.trim().toLowerCase();
    if (!needle) return dynamicGroups;
    return dynamicGroups
      .map((group) => {
        const parentMatches =
          group.label.toLowerCase().includes(needle) ||
          String(group.id).includes(needle);
        const matchingSubs = group.subcategories.filter(
          (sub) =>
            sub.label.toLowerCase().includes(needle) ||
            String(sub.id).includes(needle)
        );
        if (!parentMatches && matchingSubs.length === 0) return null;
        return {
          ...group,
          subcategories: parentMatches ? group.subcategories : matchingSubs,
        };
      })
      .filter((g): g is DynamicCategoryGroup => g !== null);
  }, [catFilter, dynamicGroups]);

  return (
    <PopoverDialog
      open={open}
      onClose={() => onOpenChange(false)}
      triggerRef={triggerRef}
      initialFocus={isTouchLikeDevice ? "panel" : "auto"}
      initialFocusRef={isTouchLikeDevice ? undefined : catFilterInputRef}
      id={popoverId}
      placement="auto"
      align={isDesktopViewport ? "right" : "stretch"}
      ariaLabel="Select Torznab categories"
      className="flex flex-col overflow-hidden w-full sm:w-80 rounded-2xl border border-border bg-background shadow-2xl z-40 p-3 space-y-2.5 animate-in fade-in zoom-in-95 duration-150"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Torznab Categories ({selectedCategories.length}/
          {MAX_TORZNAB_CATEGORIES})
        </span>
        {selectedCategories.length > 0 && (
          <button
            type="button"
            onClick={() => onClearFromPopover(catFilterInputRef)}
            className="text-xs font-semibold text-destructive hover:underline"
          >
            Clear all
          </button>
        )}
      </div>

      <Input
        ref={catFilterInputRef}
        type="text"
        value={catFilter}
        onChange={(e) => setCatFilter(e.target.value)}
        placeholder="Filter categories (e.g. UHD, Anime, 2045)..."
        aria-label="Filter categories"
        className="h-8 text-xs rounded-lg"
      />

      <div className="flex-1 min-h-0 max-h-64 overflow-y-auto overscroll-contain pr-1 space-y-2.5">
        {filteredCategoryGroups.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-4">
            No matching categories
          </p>
        ) : (
          filteredCategoryGroups.map((group) => {
            const parentChecked = selectedCategories.includes(group.id);
            return (
              <div key={group.id} className="space-y-1">
                <label className="flex items-center gap-2 min-h-7 px-1.5 py-1 rounded-md hover:bg-muted/50 cursor-pointer text-xs font-bold text-foreground">
                  <input
                    type="checkbox"
                    checked={parentChecked}
                    onChange={() => onToggleCategory(group.id)}
                    aria-label={group.label}
                    className="h-4 w-4 rounded accent-primary cursor-pointer"
                  />
                  <span>{group.label}</span>
                  <span className="ml-auto text-[10px] font-mono text-muted-foreground whitespace-nowrap">
                    {group.id}
                    {typeof group.indexerCount === "number" && (
                      <span>
                        {" "}
                        · {group.indexerCount} indexer
                        {group.indexerCount === 1 ? "" : "s"}
                      </span>
                    )}
                  </span>
                </label>
                <div className="pl-5 grid grid-cols-1 gap-0.5">
                  {group.subcategories.map((sub) => {
                    const subChecked = selectedCategories.includes(sub.id);
                    return (
                      <label
                        key={sub.id}
                        className="flex items-center gap-2 min-h-7 px-1.5 py-1 rounded-md hover:bg-muted/50 cursor-pointer text-xs text-foreground/85"
                      >
                        <input
                          type="checkbox"
                          checked={subChecked}
                          onChange={() => onToggleCategory(sub.id)}
                          aria-label={sub.label}
                          className="h-4 w-4 rounded accent-primary cursor-pointer"
                        />
                        <span className="truncate">{sub.label}</span>
                        <span className="ml-auto text-[10px] font-mono text-muted-foreground whitespace-nowrap">
                          {sub.id}
                          {typeof sub.indexerCount === "number" && (
                            <span>
                              {" "}
                              · {sub.indexerCount} indexer
                              {sub.indexerCount === 1 ? "" : "s"}
                            </span>
                          )}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </PopoverDialog>
  );
}
