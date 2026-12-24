export type PopoverPlacement = "top" | "bottom" | "auto";
export type PopoverAlign = "left" | "right" | "stretch";
export type ResolvedPopoverSide = "top" | "bottom";

export const VIEWPORT_MARGIN_PX = 12;
const POPOVER_GAP_PX = 8;

export interface FixedCoordinates {
  side: ResolvedPopoverSide;
  left: number;
  top?: number | undefined;
  bottom?: number | undefined;
  width?: number | undefined;
}

export interface PopoverPlacementResult {
  fixedCoords: FixedCoordinates | null;
  resolvedSide: ResolvedPopoverSide;
  clampedMaxHeight: number | undefined;
}

export function computePopoverPlacement({
  triggerRect,
  panelWidth,
  panelHeight,
  panelScrollHeight,
  viewportWidth,
  viewportHeight,
  placement,
  align,
}: {
  triggerRect: DOMRect;
  panelWidth: number;
  panelHeight: number;
  panelScrollHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  placement: PopoverPlacement;
  align: PopoverAlign;
}): PopoverPlacementResult {
  const hasZeroTriggerRect =
    triggerRect.top === 0 &&
    triggerRect.bottom === 0 &&
    triggerRect.width === 0 &&
    triggerRect.height === 0;
  if (hasZeroTriggerRect || viewportHeight <= 0) {
    return {
      fixedCoords: null,
      resolvedSide: placement === "top" ? "top" : "bottom",
      clampedMaxHeight: undefined,
    };
  }

  const spaceAbove = Math.max(
    0,
    triggerRect.top - VIEWPORT_MARGIN_PX - POPOVER_GAP_PX
  );
  const spaceBelow = Math.max(
    0,
    viewportHeight - triggerRect.bottom - VIEWPORT_MARGIN_PX - POPOVER_GAP_PX
  );
  const desiredHeight = Math.max(panelScrollHeight, panelHeight);

  let nextSide: ResolvedPopoverSide;
  if (placement === "auto") {
    if (desiredHeight > 0 && spaceBelow >= desiredHeight) {
      nextSide = "bottom";
    } else if (desiredHeight > 0 && spaceAbove >= desiredHeight) {
      nextSide = "top";
    } else {
      nextSide = spaceBelow >= spaceAbove ? "bottom" : "top";
    }
  } else if (placement === "top") {
    nextSide =
      desiredHeight > 0 && spaceAbove < desiredHeight && spaceBelow > spaceAbove
        ? "bottom"
        : "top";
  } else {
    nextSide =
      desiredHeight > 0 && spaceBelow < desiredHeight && spaceAbove > spaceBelow
        ? "top"
        : "bottom";
  }

  const available = nextSide === "bottom" ? spaceBelow : spaceAbove;
  const clampedMaxHeight = available > 0 ? Math.floor(available) : undefined;

  const maxAllowedWidth = Math.max(0, viewportWidth - VIEWPORT_MARGIN_PX * 2);
  const stretchedWidth =
    align === "stretch" && triggerRect.width > 0
      ? Math.min(Math.round(triggerRect.width), maxAllowedWidth)
      : undefined;
  const effectiveWidth =
    stretchedWidth ??
    (panelWidth > 0 ? Math.min(panelWidth, maxAllowedWidth) : 0);

  let desiredLeft =
    align === "right" && effectiveWidth > 0
      ? triggerRect.right - effectiveWidth
      : triggerRect.left;

  if (viewportWidth > 0) {
    if (effectiveWidth > 0) {
      desiredLeft = Math.min(
        desiredLeft,
        viewportWidth - VIEWPORT_MARGIN_PX - effectiveWidth
      );
    }
    desiredLeft = Math.max(VIEWPORT_MARGIN_PX, desiredLeft);
  }

  const fixedCoords: FixedCoordinates = {
    side: nextSide,
    left: Math.round(desiredLeft),
    ...(nextSide === "top"
      ? {
          bottom: Math.max(
            VIEWPORT_MARGIN_PX,
            Math.round(viewportHeight - triggerRect.top + POPOVER_GAP_PX)
          ),
        }
      : {
          top: Math.max(
            VIEWPORT_MARGIN_PX,
            Math.round(triggerRect.bottom + POPOVER_GAP_PX)
          ),
        }),
    ...(stretchedWidth !== undefined ? { width: stretchedWidth } : {}),
  };

  return { fixedCoords, resolvedSide: nextSide, clampedMaxHeight };
}
