import { describe, expect, it } from "vitest";

import { assessDiskCapacity, sumResultBytes } from "./diskCapacity";

const GIB = 1024 * 1024 * 1024;

describe("diskCapacity", () => {
  it("sums positive finite result sizes", () => {
    expect(
      sumResultBytes([
        { Size: 100 },
        { Size: undefined },
        { Size: -5 },
        { Size: Number.NaN },
        { Size: 250 },
      ])
    ).toBe(350);
  });

  it("returns unknown when free space or required size is unavailable", () => {
    expect(assessDiskCapacity(10 * GIB, null).level).toBe("unknown");
    expect(assessDiskCapacity(0, 50 * GIB).level).toBe("unknown");
    expect(assessDiskCapacity(10 * GIB, -1).level).toBe("unknown");
  });

  it("returns ok when ample free space remains", () => {
    const res = assessDiskCapacity(10 * GIB, 100 * GIB);
    expect(res.level).toBe("ok");
    expect(res.requiresConfirmation).toBe(false);
    expect(res.deficitBytes).toBe(0);
    expect(res.remainingBytes).toBe(90 * GIB);
    expect(res.usagePercent).toBe(10);
  });

  it("returns tight when remaining headroom is under 10% or 5 GiB", () => {
    const res = assessDiskCapacity(92 * GIB, 100 * GIB);
    expect(res.level).toBe("tight");
    expect(res.requiresConfirmation).toBe(false);

    const smallDisk = assessDiskCapacity(4 * GIB, 8 * GIB);
    expect(smallDisk.level).toBe("tight");
  });

  it("returns insufficient with deficit and requiresConfirmation when required exceeds free", () => {
    const res = assessDiskCapacity(60 * GIB, 40 * GIB);
    expect(res.level).toBe("insufficient");
    expect(res.requiresConfirmation).toBe(true);
    expect(res.deficitBytes).toBe(20 * GIB);
    expect(res.usagePercent).toBe(100);
  });
});
