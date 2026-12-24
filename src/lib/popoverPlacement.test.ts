import { describe, expect, it } from "vitest";

import { computePopoverPlacement } from "./popoverPlacement";

function makeRect(overrides: Partial<DOMRect>): DOMRect {
  return {
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    width: 0,
    height: 0,
    x: 0,
    y: 0,
    toJSON: () => {},
    ...overrides,
  } as DOMRect;
}

describe("computePopoverPlacement", () => {
  it("falls back to null fixedCoords when trigger rect is all zeros", () => {
    const res = computePopoverPlacement({
      triggerRect: makeRect({}),
      panelWidth: 200,
      panelHeight: 100,
      panelScrollHeight: 100,
      viewportWidth: 1024,
      viewportHeight: 768,
      placement: "auto",
      align: "left",
    });
    expect(res).toEqual({
      fixedCoords: null,
      resolvedSide: "bottom",
      clampedMaxHeight: undefined,
    });
  });

  it("places below when there is sufficient space below", () => {
    const res = computePopoverPlacement({
      triggerRect: makeRect({
        top: 100,
        bottom: 132,
        left: 20,
        right: 120,
        width: 100,
        height: 32,
      }),
      panelWidth: 200,
      panelHeight: 150,
      panelScrollHeight: 150,
      viewportWidth: 1024,
      viewportHeight: 768,
      placement: "auto",
      align: "left",
    });
    expect(res.resolvedSide).toBe("bottom");
    expect(res.fixedCoords).toMatchObject({
      side: "bottom",
      left: 20,
      top: 140,
    });
  });

  it("flips to top when trigger is near the bottom", () => {
    const res = computePopoverPlacement({
      triggerRect: makeRect({
        top: 720,
        bottom: 752,
        left: 400,
        right: 500,
        width: 100,
        height: 32,
      }),
      panelWidth: 200,
      panelHeight: 200,
      panelScrollHeight: 200,
      viewportWidth: 1024,
      viewportHeight: 800,
      placement: "auto",
      align: "right",
    });
    expect(res.resolvedSide).toBe("top");
    expect(res.fixedCoords?.side).toBe("top");
    expect(res.fixedCoords?.left).toBe(300);
  });
});
