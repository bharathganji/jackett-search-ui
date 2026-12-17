import { describe, expect, it } from "vitest";

import { getNextMenuIndex } from "./menuNavigation";

describe("getNextMenuIndex", () => {
  it("returns -1 when itemCount is 0 or negative", () => {
    expect(getNextMenuIndex(0, "ArrowDown", 0)).toBe(-1);
    expect(getNextMenuIndex(0, "ArrowUp", -2)).toBe(-1);
  });

  it("wraps around on ArrowDown and ArrowUp", () => {
    expect(getNextMenuIndex(0, "ArrowDown", 3)).toBe(1);
    expect(getNextMenuIndex(2, "ArrowDown", 3)).toBe(0);
    expect(getNextMenuIndex(0, "ArrowUp", 3)).toBe(2);
    expect(getNextMenuIndex(2, "ArrowUp", 3)).toBe(1);
  });

  it("jumps to first and last items on Home and End", () => {
    expect(getNextMenuIndex(2, "Home", 5)).toBe(0);
    expect(getNextMenuIndex(0, "End", 5)).toBe(4);
  });
});
