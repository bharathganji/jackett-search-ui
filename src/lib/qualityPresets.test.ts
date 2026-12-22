import { describe, expect, it } from "vitest";

import {
  DEFAULT_QUALITY_PRESET,
  VALID_QUALITY_PRESETS,
  isCustomQualityProfileId,
  isValidQualityPreset,
} from "./qualityPresets";

describe("qualityPresets", () => {
  it("exposes default and built-in quality presets", () => {
    expect(DEFAULT_QUALITY_PRESET).toBe("balanced_1080p");
    expect(Array.from(VALID_QUALITY_PRESETS)).toEqual([
      "balanced_1080p",
      "4k_hdr",
      "small_hevc",
      "freeleech_first",
    ]);
  });

  it("validates custom quality profile IDs", () => {
    expect(isCustomQualityProfileId("custom-remux_1")).toBe(true);
    expect(isCustomQualityProfileId("custom-")).toBe(false);
    expect(isCustomQualityProfileId("custom-" + "a".repeat(65))).toBe(false);
    expect(isCustomQualityProfileId("balanced_1080p")).toBe(false);
    expect(isCustomQualityProfileId(null)).toBe(false);
  });

  it("validates built-in and custom quality presets", () => {
    expect(isValidQualityPreset("4k_hdr")).toBe(true);
    expect(isValidQualityPreset("unknown")).toBe(false);
    expect(isValidQualityPreset(123)).toBe(false);

    const customIds = new Set(["custom-anime"]);
    expect(isValidQualityPreset("custom-anime", customIds)).toBe(true);
    expect(isValidQualityPreset("custom-other", customIds)).toBe(false);
  });
});
