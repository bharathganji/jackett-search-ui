import { describe, expect, it, vi } from "vitest";

import type { DownloadTorrentItem } from "@/lib/api";
import { resolveQualityProfile } from "@/lib/qualityProfiles";
import * as releaseParserModule from "@/lib/releaseParser";
import type { JackettSearchResult } from "@/types/search";

import { buildTvSeasonCoverage } from "./tvEpisodeCoverage";

function makeResult(
  overrides: Partial<JackettSearchResult> & { Title: string }
): JackettSearchResult {
  return {
    Link: `https://example.com/${encodeURIComponent(overrides.Title)}`,
    InfoHash: null,
    Details: `https://example.com/details/${encodeURIComponent(overrides.Title)}`,
    IndexerId: "test",
    Year: 2024,
    Size: 1_500_000_000,
    Seeders: 25,
    Leechers: 3,
    CategoryDesc: "TV",
    ...overrides,
  };
}

function makeQueueTorrent(
  overrides: Partial<DownloadTorrentItem> & { name: string; info_hash: string }
): DownloadTorrentItem {
  return {
    size: 1_500_000_000,
    progress: 1,
    state: "seeding",
    raw_state: "uploading",
    download_speed: 0,
    upload_speed: 0,
    eta: null,
    ratio: 1.5,
    category: "tv",
    tags: [],
    save_path: "/downloads/tv",
    added_on: 1700000000,
    ...overrides,
  };
}

describe("buildTvSeasonCoverage", () => {
  const profile = resolveQualityProfile("4k_hdr");

  it("computes per-season episode cells, gaps, best matches, and season packs", () => {
    const results: JackettSearchResult[] = [
      makeResult({
        Title: "Severance.S01E01.1080p.WEB-DL.H264-NTb",
        Seeders: 20,
      }),
      makeResult({
        Title: "Severance.S01E01.2160p.WEB-DL.HEVC.HDR-FLUX",
        Seeders: 80,
      }),
      makeResult({
        Title: "Severance.S01E03.1080p.WEB-DL.H264-NTb",
        Seeders: 30,
      }),
      makeResult({
        Title: "Severance.S01.Complete.2160p.WEB-DL.HEVC-FLUX",
        Seeders: 100,
      }),
    ];

    const coverage = buildTvSeasonCoverage(results, profile);
    expect(coverage).not.toBeNull();
    expect(coverage?.seasons).toHaveLength(1);

    const s1 = coverage!.seasons[0]!;
    expect(s1.seasonNumber).toBe(1);
    expect(s1.maxEpisode).toBe(3);
    expect(s1.availableCount).toBe(2);
    expect(s1.missingCount).toBe(1);
    expect(s1.inClientCount).toBe(0);
    expect(s1.seasonPacks).toHaveLength(1);
    expect(s1.bestSeasonPackResolution).toBe("2160p");

    expect(s1.cells.map((c) => c.status)).toEqual([
      "available",
      "missing",
      "available",
    ]);
    expect(s1.cells[0]?.releaseCount).toBe(2);
    expect(s1.cells[0]?.bestResolution).toBe("2160p");
    expect(s1.cells[0]?.bestMatchResult?.Title).toContain("FLUX");
    expect(s1.queueableMissingResults).toHaveLength(2);
  });

  it("marks episodes in client via both infoHash and parsed live queue torrent names", () => {
    const results: JackettSearchResult[] = [
      makeResult({
        Title: "Severance.S01E01.1080p.WEB-DL-NTb",
        InfoHash: "aabbcc11",
      }),
      makeResult({
        Title: "Severance.S01E02.1080p.WEB-DL-NTb",
        InfoHash: "ddeeff22",
      }),
      makeResult({
        Title: "Severance.S01E03.1080p.WEB-DL-NTb",
      }),
    ];

    const queueTorrents: DownloadTorrentItem[] = [
      makeQueueTorrent({
        name: "Severance.S01E02.2160p.ATVP.WEB-DL-FLUX",
        info_hash: "99999999",
      }),
    ];

    const coverage = buildTvSeasonCoverage(
      results,
      profile,
      queueTorrents,
      new Set(["aabbcc11"])
    );

    const s1 = coverage!.seasons[0]!;
    expect(s1.inClientCount).toBe(2);
    expect(s1.cells.map((c) => c.status)).toEqual([
      "in_client",
      "in_client",
      "available",
    ]);
    // Only E03 is queueable (available and not in client)
    expect(s1.queueableMissingResults).toHaveLength(1);
    expect(s1.queueableMissingResults[0]?.Title).toContain("S01E03");
  });

  it("places S00 specials in a dedicated trailing tab without gap filling", () => {
    const results: JackettSearchResult[] = [
      makeResult({ Title: "Doctor.Who.S00E05.1080p.WEB-DL-NTb" }),
      makeResult({ Title: "Doctor.Who.S01E01.1080p.WEB-DL-NTb" }),
    ];

    const coverage = buildTvSeasonCoverage(results, profile);
    expect(coverage?.seasons.map((s) => s.seasonNumber)).toEqual([1, 0]);
    const specials = coverage!.seasons[1]!;
    expect(specials.isSpecials).toBe(true);
    expect(specials.cells).toHaveLength(1);
    expect(specials.cells[0]?.episodeNumber).toBe(5);
    expect(specials.missingCount).toBe(0);
  });

  it("deduplicates multi-episode releases in queueableMissingResults", () => {
    const multiEp = makeResult({
      Title: "Show.S01E01-E02.1080p.WEB-DL-NTb",
    });
    const coverage = buildTvSeasonCoverage([multiEp], profile);
    const s1 = coverage!.seasons[0]!;
    expect(s1.cells).toHaveLength(2);
    expect(s1.queueableMissingResults).toHaveLength(1);
  });

  it("reuses getParsedRelease WeakMap cache for search results and caches repeated queue torrent names", () => {
    const uniqueSuffix = "CacheRegressionCheck99";
    const results: JackettSearchResult[] = [
      makeResult({
        Title: `Andor.${uniqueSuffix}.S01E01.1080p.WEB-DL-NTb`,
      }),
      makeResult({
        Title: `Andor.${uniqueSuffix}.S01E02.1080p.WEB-DL-NTb`,
      }),
    ];
    const queueTorrents: DownloadTorrentItem[] = [
      makeQueueTorrent({
        name: `Andor.${uniqueSuffix}.S01E01.2160p.WEB-DL-FLUX`,
        info_hash: "cache-test-hash-1",
      }),
    ];

    // Pre-warm WeakMap cache as facet extraction / scoring does
    for (const r of results) {
      releaseParserModule.getParsedRelease(r);
    }

    const parseSpy = vi.spyOn(releaseParserModule, "parseReleaseTitle");

    // First pass: search results are already in WeakMap (0 calls); queue title parsed once
    const first = buildTvSeasonCoverage(results, profile, queueTorrents);
    expect(first).not.toBeNull();
    expect(parseSpy).toHaveBeenCalledTimes(1);

    // Second pass with same search results and same queue torrent name: 0 parseReleaseTitle calls
    const second = buildTvSeasonCoverage(results, profile, queueTorrents);
    expect(second).toEqual(first);
    expect(parseSpy).toHaveBeenCalledTimes(1);

    parseSpy.mockRestore();
  });
});
