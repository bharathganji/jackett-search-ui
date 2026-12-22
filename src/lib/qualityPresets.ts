import type { BuiltInQualityPresetId, QualityPresetId } from "@/types/search";

export const DEFAULT_QUALITY_PRESET: BuiltInQualityPresetId = "balanced_1080p";

const BUILT_IN_QUALITY_PRESET_IDS: readonly BuiltInQualityPresetId[] = [
  "balanced_1080p",
  "4k_hdr",
  "small_hevc",
  "freeleech_first",
] as const;

export const VALID_QUALITY_PRESETS = new Set<string>(
  BUILT_IN_QUALITY_PRESET_IDS
);

export function isCustomQualityProfileId(value: unknown): value is string {
  return (
    typeof value === "string" && /^custom-[a-zA-Z0-9_-]{1,64}$/.test(value)
  );
}

export function isValidQualityPreset(
  value: unknown,
  customIds?: ReadonlySet<string>
): value is QualityPresetId {
  if (typeof value !== "string") return false;
  if (VALID_QUALITY_PRESETS.has(value)) return true;
  if (customIds && customIds.has(value)) return true;
  return false;
}
