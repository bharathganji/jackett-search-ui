import { describe, expect, it } from "vitest";

import { formatWatchlistAge } from "./formatWatchlistAge";

describe("formatWatchlistAge", () => {
  const now = 1_700_000_000_000;

  it("returns Never run for missing or invalid timestamps", () => {
    expect(formatWatchlistAge(undefined, now)).toBe("Never run");
    expect(formatWatchlistAge(0, now)).toBe("Never run");
    expect(formatWatchlistAge(-100, now)).toBe("Never run");
    expect(formatWatchlistAge(Number.NaN, now)).toBe("Never run");
  });

  it("formats seconds, minutes, hours, days, and months", () => {
    expect(formatWatchlistAge(now - 10_000, now)).toBe("Just now");
    expect(formatWatchlistAge(now + 5_000, now)).toBe("Just now");
    expect(formatWatchlistAge(now - 5 * 60_000, now)).toBe("5m ago");
    expect(formatWatchlistAge(now - 3 * 3_600_000, now)).toBe("3h ago");
    expect(formatWatchlistAge(now - 4 * 86_400_000, now)).toBe("4d ago");
    expect(formatWatchlistAge(now - 65 * 86_400_000, now)).toBe("2mo ago");
  });
});
