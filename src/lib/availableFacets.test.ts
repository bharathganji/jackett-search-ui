import { describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import {
  type AvailableFacetOptions,
  collectAvailableFacets,
  stabilizeAvailableFacets,
} from "./availableFacets";

describe("collectAvailableFacets", () => {
  it("collects years, seasons, audio, languages, editions, release groups, freeleech, and tracker types", () => {
    const results: JackettSearchResult[] = [
      {
        Title:
          "Severance.S02E01.2160p.WEB-DL.DDP5.1.Atmos.MULTi.Directors.Cut-NTb",
        IndexerId: "tracker1",
        Size: 5_000_000_000,
        Seeders: 50,
        Leechers: 5,
        Year: 2025,
        InfoHash: "h1",
        DownloadVolumeFactor: 0,
        TrackerType: "private",
        CategoryDesc: "TV/UHD",
        Details: "",
        Link: "",
      },
      {
        Title: "Severance.S01E01.1080p.WEB-DL-NTb",
        IndexerId: "tracker2",
        Size: 2_000_000_000,
        Seeders: 20,
        Leechers: 1,
        Year: 2022,
        InfoHash: "h2",
        CategoryDesc: "TV/HD",
        Details: "",
        Link: "",
      },
    ];

    const summary = collectAvailableFacets(results);
    expect(summary.availableYears).toEqual([2025, 2022]);
    expect(summary.availableSeasons).toEqual([1, 2]);
    expect(summary.hasFreeleech).toBe(true);
    expect(summary.hasTrackerTypes).toBe(true);
    expect(summary.hasVideoFacets).toBe(true);
    expect(summary.hasTvResults).toBe(true);
    expect(summary.availableReleaseGroups).toContain("NTb");
  });
});

describe("stabilizeAvailableFacets", () => {
  const makeFacets = (
    overrides: Partial<AvailableFacetOptions> = {}
  ): AvailableFacetOptions => ({
    availableYears: [2025, 2024],
    hasFreeleech: true,
    hasVideoFacets: true,
    hasTvResults: false,
    hasAudioResults: false,
    hasBookResults: false,
    availableSeasons: [1, 2],
    availableAudio: ["Atmos"],
    availableLanguages: ["MULTi"],
    availableAudioFlags: ["Atmos"],
    availableEditions: ["Director's Cut"],
    availableReleaseGroups: ["NTb", "FraMeSToR"],
    availableMusicFormats: [],
    availableMusicMedia: [],
    availableBookFormats: [],
    availableGenres: [],
    availableTags: [],
    hasTrackerTypes: true,
    ...overrides,
  });

  it("returns next when prev is null", () => {
    const next = makeFacets();
    expect(stabilizeAvailableFacets(null, next)).toBe(next);
  });

  it("returns prev directly when all 11 fields and array contents match", () => {
    const prev = makeFacets();
    const next = makeFacets();
    const stabilized = stabilizeAvailableFacets(prev, next);
    expect(stabilized).toBe(prev);
    expect(stabilized.availableYears).toBe(prev.availableYears);
    expect(stabilized.availableReleaseGroups).toBe(prev.availableReleaseGroups);
  });

  it("reuses unchanged array references and replaces only changed fields", () => {
    const prev = makeFacets();
    const next = makeFacets({
      availableYears: [2026, 2025, 2024],
      hasTvResults: true,
    });
    const stabilized = stabilizeAvailableFacets(prev, next);
    expect(stabilized).not.toBe(prev);
    expect(stabilized.availableYears).toBe(next.availableYears);
    expect(stabilized.hasTvResults).toBe(true);
    expect(stabilized.availableSeasons).toBe(prev.availableSeasons);
    expect(stabilized.availableAudio).toBe(prev.availableAudio);
    expect(stabilized.availableLanguages).toBe(prev.availableLanguages);
    expect(stabilized.availableAudioFlags).toBe(prev.availableAudioFlags);
    expect(stabilized.availableEditions).toBe(prev.availableEditions);
    expect(stabilized.availableReleaseGroups).toBe(prev.availableReleaseGroups);
  });
});
