import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import {
  CUSTOM_QUALITY_PROFILES_STORAGE_KEY,
  useQualityProfiles,
} from "./useQualityProfiles";

describe("useQualityProfiles", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("exposes built-in profiles and supports create, duplicate, update, and delete", () => {
    const { result } = renderHook(() => useQualityProfiles());
    expect(result.current.allProfiles.length).toBeGreaterThanOrEqual(4);
    expect(result.current.customProfiles).toHaveLength(0);

    let createdId = "";
    act(() => {
      const created = result.current.createProfile({
        label: "Anime Compact",
        description: "Prefer 1080p HEVC",
      });
      createdId = created?.id ?? "";
    });
    expect(createdId).toMatch(/^custom-/);
    expect(result.current.customProfiles).toHaveLength(1);
    expect(result.current.resolveProfile(createdId).label).toBe(
      "Anime Compact"
    );

    act(() => {
      result.current.updateProfile(createdId, { label: "Anime 1080p" });
    });
    expect(result.current.resolveProfile(createdId).label).toBe("Anime 1080p");

    let dupId = "";
    act(() => {
      const dup = result.current.duplicateProfile("remux-4k", "My 4K");
      dupId = dup?.id ?? "";
    });
    expect(dupId).toMatch(/^custom-/);
    expect(result.current.customProfiles).toHaveLength(2);

    act(() => {
      result.current.deleteProfile(createdId);
    });
    expect(result.current.customProfiles).toHaveLength(1);
    expect(result.current.customProfiles[0]?.id).toBe(dupId);
  });

  it("sanitizes corrupted localStorage payloads safely", () => {
    window.localStorage.setItem(
      CUSTOM_QUALITY_PROFILES_STORAGE_KEY,
      JSON.stringify({ not: "an-array" })
    );
    const { result } = renderHook(() => useQualityProfiles());
    expect(result.current.customProfiles).toEqual([]);
  });

  it("supports merge and replace imports", () => {
    const { result } = renderHook(() => useQualityProfiles());
    const baseWeights = result.current.allProfiles[0]!.weights;

    act(() => {
      result.current.importCustomProfiles(
        [
          {
            id: "custom-a1",
            label: "Profile A",
            shortLabel: "Profile A",
            description: "",
            builtIn: false,
            weights: baseWeights,
          },
        ],
        "merge"
      );
    });
    expect(result.current.customProfiles).toHaveLength(1);

    act(() => {
      result.current.importCustomProfiles(
        [
          {
            id: "custom-b2",
            label: "Profile B",
            shortLabel: "Profile B",
            description: "",
            builtIn: false,
            weights: baseWeights,
          },
        ],
        "replace"
      );
    });
    expect(result.current.customProfiles.map((p) => p.id)).toEqual([
      "custom-b2",
    ]);
  });
});
