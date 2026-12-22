import { describe, expect, it } from "vitest";

import {
  BYTES_PER_MIB,
  buildTorrentLimitUpdates,
  bytesPerSecToMbPerSecInput,
  convertMinSeedTimeSecondsToMinutes,
  formatRatioLimitBadge,
  formatSeedTimeLimitBadge,
  formatSeedingDuration,
  formatSpeedCapBadge,
  mbPerSecToBytesPerSec,
  parseNonNegativeFloatInput,
  parseNonNegativeIntInput,
} from "./torrentLimits";

describe("torrentLimits", () => {
  it("converts MB/s to bytes/s and back", () => {
    expect(mbPerSecToBytesPerSec(2.5)).toBe(Math.round(2.5 * BYTES_PER_MIB));
    expect(bytesPerSecToMbPerSecInput(2 * BYTES_PER_MIB)).toBe("2");
    expect(bytesPerSecToMbPerSecInput(0)).toBe("");
    expect(bytesPerSecToMbPerSecInput(-1)).toBe("");
    expect(bytesPerSecToMbPerSecInput(null)).toBe("");
  });

  it("parses non-negative float and integer inputs", () => {
    expect(parseNonNegativeFloatInput("")).toEqual({
      valid: true,
      value: null,
    });
    expect(parseNonNegativeFloatInput("1.5")).toEqual({
      valid: true,
      value: 1.5,
    });
    expect(parseNonNegativeFloatInput("-0.5").valid).toBe(false);
    expect(parseNonNegativeFloatInput("abc").valid).toBe(false);

    expect(parseNonNegativeIntInput("")).toEqual({ valid: true, value: null });
    expect(parseNonNegativeIntInput("1440")).toEqual({
      valid: true,
      value: 1440,
    });
    expect(parseNonNegativeIntInput("1.5").valid).toBe(false);
    expect(parseNonNegativeIntInput("-10").valid).toBe(false);
  });

  it("converts H&R MinimumSeedTime seconds to ceil minutes", () => {
    expect(convertMinSeedTimeSecondsToMinutes(0)).toBeNull();
    expect(convertMinSeedTimeSecondsToMinutes(null)).toBeNull();
    expect(convertMinSeedTimeSecondsToMinutes(61)).toBe(2);
    expect(convertMinSeedTimeSecondsToMinutes(259200)).toBe(4320);
  });

  it("formats seeding duration and limit badges", () => {
    expect(formatSeedingDuration(null)).toBeNull();
    expect(formatSeedingDuration(0)).toBeNull();
    expect(formatSeedingDuration(45)).toBe("Seed <1m");
    expect(formatSeedingDuration(900)).toBe("Seed 15m");
    expect(formatSeedingDuration(5400)).toBe("Seed 1h 30m");
    expect(formatSeedingDuration(7200)).toBe("Seed 2h");
    expect(formatSeedingDuration(4 * 86400 + 6 * 3600)).toBe("Seed 4d 6h");
    expect(formatSeedingDuration(2 * 86400)).toBe("Seed 2d");

    expect(formatSeedTimeLimitBadge(45)).toBe("45m");
    expect(formatSeedTimeLimitBadge(120)).toBe("2h");
    expect(formatSeedTimeLimitBadge(150)).toBe("2h 30m");
    expect(formatSeedTimeLimitBadge(4320)).toBe("3d");

    expect(formatRatioLimitBadge(2)).toBe("Ratio 2x");
    expect(formatRatioLimitBadge(1.25)).toBe("Ratio 1.25x");
    expect(formatSpeedCapBadge("DL cap", 5 * BYTES_PER_MIB)).toContain(
      "DL cap"
    );
    expect(formatSpeedCapBadge("UL cap", 2 * BYTES_PER_MIB)).toContain(
      "UL cap"
    );
  });

  it("collects per-field errors for all invalid touched limit inputs", () => {
    const result = buildTorrentLimitUpdates({
      ratio: { touched: true, value: "-1" },
      seedTime: { touched: true, value: "1.5" },
      downloadLimit: { touched: true, value: "-5" },
      uploadLimit: { touched: true, value: "2" },
    });

    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.error).toBe("Ratio limit: Must be 0 or greater");
      expect(result.fieldErrors).toEqual({
        ratio: "Must be 0 or greater",
        seedTime: "Must be a whole number >= 0",
        downloadLimit: "Must be 0 or greater",
      });
    }
  });
});
