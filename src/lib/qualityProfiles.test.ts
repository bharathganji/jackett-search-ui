import { describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import {
  BUILT_IN_QUALITY_PROFILES,
  QUALITY_PRESETS,
  cloneQualityProfileWeights,
  compareByQualityPreset,
  isValidQualityPreset,
  prepareQualityProfileTerms,
  scoreResultForQualityPreset,
  scoreResultForQualityProfile,
  sortByQualityPreset,
} from "./qualityProfiles";

function makeResult(
  overrides: Partial<JackettSearchResult>
): JackettSearchResult {
  return {
    Title: "Movie.2024.1080p.WEB-DL.x264-GRP",
    IndexerId: "idx1",
    Size: 4 * 1024 ** 3,
    Seeders: 50,
    Leechers: 5,
    Year: 2024,
    InfoHash: "aaa",
    Link: "",
    Details: "",
    ...overrides,
  };
}

describe("qualityProfiles", () => {
  it("validates quality preset IDs", () => {
    expect(isValidQualityPreset("balanced_1080p")).toBe(true);
    expect(isValidQualityPreset("4k_hdr")).toBe(true);
    expect(isValidQualityPreset("small_hevc")).toBe(true);
    expect(isValidQualityPreset("freeleech_first")).toBe(true);
    expect(isValidQualityPreset("unknown")).toBe(false);
    expect(isValidQualityPreset(123)).toBe(false);
  });

  it("ranks 4K DV REMUX Atmos highest under 4k_hdr preset", () => {
    const remux4k = makeResult({
      Title: "Dune.2024.2160p.BluRay.REMUX.DV.HEVC.Atmos-FGT",
      Size: 60 * 1024 ** 3,
      Seeders: 40,
    });
    const encode1080 = makeResult({
      Title: "Dune.2024.1080p.WEB-DL.x264-GRP",
      Size: 5 * 1024 ** 3,
      Seeders: 80,
    });

    expect(scoreResultForQualityPreset(remux4k, "4k_hdr")).toBeGreaterThan(
      scoreResultForQualityPreset(encode1080, "4k_hdr")
    );
    expect(
      compareByQualityPreset(remux4k, encode1080, "4k_hdr", "desc")
    ).toBeLessThan(0);
  });

  it("ranks compact HEVC releases highest under small_hevc preset", () => {
    const smallHevc = makeResult({
      Title: "Dune.2024.1080p.WEB-DL.HEVC-PSA",
      Size: 1.8 * 1024 ** 3,
      Seeders: 60,
    });
    const hugeRemux = makeResult({
      Title: "Dune.2024.2160p.BluRay.REMUX.HEVC-FGT",
      Size: 55 * 1024 ** 3,
      Seeders: 60,
    });

    expect(
      scoreResultForQualityPreset(smallHevc, "small_hevc")
    ).toBeGreaterThan(scoreResultForQualityPreset(hugeRemux, "small_hevc"));
  });

  it("ranks Freeleech releases ahead of standard ratio releases under freeleech_first", () => {
    const fl = makeResult({
      Title: "Dune.2024.1080p.BluRay.x264-GRP",
      DownloadVolumeFactor: 0,
      UploadVolumeFactor: 2,
      Seeders: 25,
    });
    const standard = makeResult({
      Title: "Dune.2024.1080p.BluRay.x264-GRP",
      DownloadVolumeFactor: 1,
      Seeders: 100,
    });

    expect(scoreResultForQualityPreset(fl, "freeleech_first")).toBeGreaterThan(
      scoreResultForQualityPreset(standard, "freeleech_first")
    );
  });

  it("penalizes CAM and dead torrents under balanced_1080p", () => {
    const good1080 = makeResult({
      Title: "Dune.2024.1080p.WEB-DL.x264-GRP",
      Size: 4 * 1024 ** 3,
      Seeders: 50,
    });
    const cam = makeResult({
      Title: "Dune.2024.HDCAM.x264-BAD",
      Size: 2 * 1024 ** 3,
      Seeders: 50,
    });
    const dead = makeResult({
      Title: "Dune.2024.1080p.WEB-DL.x264-GRP",
      Size: 4 * 1024 ** 3,
      Seeders: 0,
    });

    expect(
      scoreResultForQualityPreset(good1080, "balanced_1080p")
    ).toBeGreaterThan(scoreResultForQualityPreset(cam, "balanced_1080p"));
    expect(
      scoreResultForQualityPreset(good1080, "balanced_1080p")
    ).toBeGreaterThan(scoreResultForQualityPreset(dead, "balanced_1080p"));
  });

  it("sortByQualityPreset matches compareByQualityPreset ordering for asc and desc across all presets", () => {
    const items = [
      makeResult({
        Title: "Movie.2024.2160p.BluRay.REMUX.DV.HEVC.Atmos-FGT",
        Size: 60 * 1024 ** 3,
        Seeders: 40,
      }),
      makeResult({
        Title: "Movie.2024.1080p.WEB-DL.HEVC-PSA",
        Size: 1.8 * 1024 ** 3,
        Seeders: 60,
        DownloadVolumeFactor: 0,
      }),
      makeResult({
        Title: "Movie.2024.1080p.WEB-DL.x264-GRP",
        Size: 4 * 1024 ** 3,
        Seeders: 50,
      }),
      makeResult({
        Title: "Movie.2024.1080p.WEB-DL.x264-GRP",
        Size: 3 * 1024 ** 3,
        Seeders: 50,
      }),
      makeResult({
        Title: "Movie.2024.HDCAM.x264-BAD",
        Size: 2 * 1024 ** 3,
        Seeders: 0,
      }),
    ];

    for (const preset of QUALITY_PRESETS) {
      for (const direction of ["desc", "asc"] as const) {
        const expected = [...items].sort((a, b) =>
          compareByQualityPreset(a, b, preset.id, direction)
        );
        const actual = sortByQualityPreset(items, preset.id, direction);
        expect(actual).toEqual(expected);
      }
    }
  });

  it("scoreResultForQualityProfile matches with and without prepared terms including empty keywords", () => {
    const base = BUILT_IN_QUALITY_PROFILES[0]!;
    const weights = cloneQualityProfileWeights(base.weights);
    weights.preferredGroups = ["NTb", "Framestor"];
    weights.preferredGroupBonus = 20;
    weights.penalizedKeywords = ["", "CAM", "Dubbed"];
    weights.penalizedKeywordPenalty = -30;
    const customProfile = { ...base, id: "custom-1", builtIn: false, weights };
    const prepared = prepareQualityProfileTerms(customProfile);

    expect(prepared.penalizedKeywordsLower).toEqual(["cam", "dubbed"]);

    const samples = [
      makeResult({ Title: "Movie.2024.1080p.WEB-DL.H264-ntb" }),
      makeResult({ Title: "Movie.2024.1080p.CAM.dubbed.x264-FRAMESTOR" }),
      makeResult({ Title: "Movie.2024.2160p.BluRay.x265-OTHER" }),
    ];

    for (const sample of samples) {
      expect(
        scoreResultForQualityProfile(sample, customProfile, prepared)
      ).toBe(scoreResultForQualityProfile(sample, customProfile));
    }
  });
});
