import { describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { collectAvailableFacets } from "./availableFacets";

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
