import { describe, expect, it } from "vitest";

import { BYTES_PER_GB, parseSizeBytes } from "./sizeUtils";

describe("sizeUtils", () => {
  it("exports BYTES_PER_GB as 1024^3", () => {
    expect(BYTES_PER_GB).toBe(1073741824);
  });

  it("parses numeric and string byte sizes safely", () => {
    expect(parseSizeBytes(2048)).toBe(2048);
    expect(parseSizeBytes("4096")).toBe(4096);
    expect(parseSizeBytes("123.45")).toBe(123.45);
    expect(parseSizeBytes(-50)).toBe(0);
    expect(parseSizeBytes(Number.NaN)).toBe(0);
    expect(parseSizeBytes(Number.POSITIVE_INFINITY)).toBe(0);
    expect(parseSizeBytes("not-a-number")).toBe(0);
  });
});
