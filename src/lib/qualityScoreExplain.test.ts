import { describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import {
  BUILT_IN_QUALITY_PROFILES,
  type QualityProfile,
  cloneQualityProfileWeights,
  prepareQualityProfileTerms,
  scoreResultForQualityProfile,
} from "./qualityProfiles";
import {
  explainQualityProfileScore,
  formatScoreDelta,
  formatSizeBandLabel,
} from "./qualityScoreExplain";

function makeResult(
  overrides: Partial<JackettSearchResult> = {}
): JackettSearchResult {
  return {
    Title: "Dune.2021.2160p.UHD.BluRay.REMUX.DV.TrueHD.Atmos.HEVC-Framestor",
    IndexerId: "tracker-a",
    Link: "https://example.com/torrent.torrent",
    Details: "https://example.com/details",
    Size: 45 * 1024 ** 3,
    Seeders: 42,
    Leechers: 5,
    CategoryDesc: "Movies",
    Relevance: 0.85,
    DownloadVolumeFactor: 0,
    UploadVolumeFactor: 2,
    InfoHash: "h1",
    Year: 2021,
    ...overrides,
  };
}

describe("explainQualityProfileScore", () => {
  it("matches scoreResultForQualityProfile across all built-in profiles", () => {
    const samples: JackettSearchResult[] = [
      makeResult(),
      makeResult({
        Title: "Show.S01E01.1080p.WEB-DL.x264-NTb",
        Size: 2.4 * 1024 ** 3,
        Seeders: 100,
        DownloadVolumeFactor: 0.5,
        UploadVolumeFactor: 1,
      }),
      makeResult({
        Title: "Movie.2024.720p.HDCAM.CAM.x264-BADGRP",
        Size: 0.9 * 1024 ** 3,
        Seeders: 0,
        Relevance: 0.3,
        DownloadVolumeFactor: 1,
        UploadVolumeFactor: 1,
      }),
    ];

    for (const profile of BUILT_IN_QUALITY_PROFILES) {
      const prepared = prepareQualityProfileTerms(profile);
      for (const sample of samples) {
        const directScore = scoreResultForQualityProfile(sample, profile);
        const explained = explainQualityProfileScore(sample, profile);
        const explainedPrepared = explainQualityProfileScore(
          sample,
          profile,
          prepared
        );
        const factorSum = explained.factors.reduce((s, f) => s + f.delta, 0);

        expect(explained.total).toBeCloseTo(directScore, 6);
        expect(factorSum).toBeCloseTo(directScore, 6);
        expect(explainedPrepared.total).toBeCloseTo(directScore, 6);
      }
    }
  });

  it("includes preferred group bonus and penalized keyword factors", () => {
    const weights = cloneQualityProfileWeights(
      BUILT_IN_QUALITY_PROFILES[0]!.weights
    );
    weights.preferredGroups = ["Framestor"];
    weights.preferredGroupBonus = 18;
    weights.penalizedKeywords = ["dubbed", "cam"];
    weights.penalizedKeywordPenalty = -30;

    const customProfile: QualityProfile = {
      id: "custom_test",
      label: "Custom Test",
      shortLabel: "Custom",
      description: "",
      builtIn: false,
      weights,
    };

    const result = makeResult({
      Title: "Movie.2024.1080p.BluRay.DUBBED.HEVC-Framestor",
    });

    const direct = scoreResultForQualityProfile(result, customProfile);
    const explained = explainQualityProfileScore(result, customProfile);
    const prepared = prepareQualityProfileTerms(customProfile);
    const explainedPrepared = explainQualityProfileScore(
      result,
      customProfile,
      prepared
    );

    expect(explained.total).toBeCloseTo(direct, 6);
    expect(explainedPrepared.total).toBeCloseTo(direct, 6);
    expect(
      explained.factors.some((f) => f.category === "group" && f.delta === 18)
    ).toBe(true);
    expect(
      explained.factors.some((f) => f.category === "keyword" && f.delta === -30)
    ).toBe(true);
  });

  it("formats size band labels and score deltas cleanly", () => {
    expect(formatSizeBandLabel({ maxGb: 4, weight: 8 })).toBe("≤4 GB");
    expect(formatSizeBandLabel({ minGb: 4, maxGb: 15, weight: 6 })).toBe(
      "≥4–15 GB"
    );
    expect(
      formatSizeBandLabel({ minGb: 15, minExclusive: true, weight: -10 })
    ).toBe(">15 GB");
    expect(formatSizeBandLabel({ weight: 0 })).toBe("Any size");

    expect(formatScoreDelta(12)).toBe("+12");
    expect(formatScoreDelta(12.34)).toBe("+12.3");
    expect(formatScoreDelta(-40)).toBe("-40");
    expect(formatScoreDelta(0)).toBe("0");
  });
});
