import { describe, expect, it } from "vitest";

import { selectVariants } from "./select-variants";

describe("selectVariants", () => {
  it("returns default size classes", () => {
    expect(selectVariants()).toContain("ui-select");
    expect(selectVariants()).toContain("ui-select-size-default");
  });

  it("supports sm and pill size variants", () => {
    expect(selectVariants({ size: "sm" })).toContain("ui-select-size-sm");
    expect(selectVariants({ size: "pill" })).toContain("ui-select-size-pill");
  });
});
