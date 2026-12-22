import { describe, expect, it } from "vitest";

import { convertSizeToGB } from "./formatSize";

describe("convertSizeToGB", () => {
  it("returns N/A for falsy or non-numeric inputs", () => {
    expect(convertSizeToGB(0)).toBe("N/A");
    expect(convertSizeToGB("")).toBe("N/A");
    expect(convertSizeToGB("not-a-number")).toBe("N/A");
  });

  it("formats KB, MB, and GB values", () => {
    expect(convertSizeToGB(2048)).toBe("2.00 KB");
    expect(convertSizeToGB(5 * 1024 * 1024)).toBe("5.00 MB");
    expect(convertSizeToGB(2 * 1024 * 1024 * 1024)).toBe("2.00 GB");
    expect(convertSizeToGB(String(3 * 1024 * 1024 * 1024))).toBe("3.00 GB");
  });
});
