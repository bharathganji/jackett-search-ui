import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import {
  RELEASE_RULES_STORAGE_KEY,
  isResultBlockedByRules,
  prepareReleaseRules,
  useReleaseRules,
} from "./useReleaseRules";

const makeResult = (title: string): JackettSearchResult => ({
  Title: title,
  Link: "magnet:?xt=urn:btih:abc",
  InfoHash: "abc",
  Seeders: 25,
  Leechers: 3,
  Size: 2 * 1024 ** 3,
  IndexerId: "1337x",
  Year: 2024,
  Details: "https://example.com/1",
});

describe("useReleaseRules", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("adds, deduplicates, removes, bypasses, and clears blocked groups & keywords", () => {
    const { result } = renderHook(() => useReleaseRules());
    expect(result.current.hasActiveRules).toBe(false);

    act(() => {
      result.current.addBlockedGroup("YTS");
      result.current.addBlockedGroup("yts");
      result.current.addBlockedKeyword("CAM");
    });

    expect(result.current.blockedGroups).toEqual(["YTS"]);
    expect(result.current.blockedKeywords).toEqual(["CAM"]);
    expect(result.current.hasActiveRules).toBe(true);

    expect(
      isResultBlockedByRules(
        makeResult("Dune.2024.1080p.BluRay.x264-YTS"),
        result.current.rules
      )
    ).toBe(true);
    expect(
      isResultBlockedByRules(
        makeResult("Dune.2024.HDCAM.x264-NOGRP"),
        result.current.rules
      )
    ).toBe(true);
    expect(
      isResultBlockedByRules(
        makeResult("Dune.2024.2160p.REMUX-FraMeSToR"),
        result.current.rules
      )
    ).toBe(false);

    act(() => {
      result.current.toggleBypassRules();
    });
    expect(result.current.bypassRules).toBe(true);

    act(() => {
      result.current.removeBlockedGroup("yts");
      result.current.removeBlockedKeyword("cam");
    });
    expect(result.current.hasActiveRules).toBe(false);
  });

  it("sanitizes corrupted localStorage shapes safely", () => {
    window.localStorage.setItem(
      RELEASE_RULES_STORAGE_KEY,
      JSON.stringify("corrupted-string")
    );
    const { result } = renderHook(() => useReleaseRules());
    expect(result.current.rules).toEqual({
      blockedGroups: [],
      blockedKeywords: [],
    });
  });

  it("supports merge and replace imports", () => {
    const { result } = renderHook(() => useReleaseRules());
    act(() => {
      result.current.addBlockedGroup("YTS");
    });
    act(() => {
      result.current.importReleaseRules(
        { blockedGroups: ["RARBG"], blockedKeywords: ["TS"] },
        "merge"
      );
    });
    expect(result.current.blockedGroups).toEqual(["YTS", "RARBG"]);
    expect(result.current.blockedKeywords).toEqual(["TS"]);

    act(() => {
      result.current.importReleaseRules(
        { blockedGroups: ["ONLY"], blockedKeywords: [] },
        "replace"
      );
    });
    expect(result.current.blockedGroups).toEqual(["ONLY"]);
    expect(result.current.blockedKeywords).toEqual([]);
  });

  it("matches identically with and without prepareReleaseRules across mixed casing", () => {
    const rules = {
      blockedGroups: ["YTS", "BadGroup"],
      blockedKeywords: ["HDCAM", "KORSUB"],
    };
    const prepared = prepareReleaseRules(rules);
    const samples = [
      makeResult("Dune.2024.1080p.BluRay.x264-yts"),
      makeResult("Dune.2024.1080p.WEBRip.x264-BADGROUP"),
      makeResult("Dune.2024.hdcam.x264-CLEAN"),
      makeResult("Dune.2024.1080p.korsub.WEB-DL-NTb"),
      makeResult("Dune.2024.2160p.WEB-DL.DDP5.1.H.265-NTb"),
    ];

    for (const sample of samples) {
      expect(isResultBlockedByRules(sample, rules, prepared)).toBe(
        isResultBlockedByRules(sample, rules)
      );
    }
    expect(isResultBlockedByRules(samples[0]!, rules, prepared)).toBe(true);
    expect(isResultBlockedByRules(samples[2]!, rules, prepared)).toBe(true);
    expect(isResultBlockedByRules(samples[4]!, rules, prepared)).toBe(false);
  });
});
