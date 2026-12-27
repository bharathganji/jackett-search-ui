import { describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import {
  type QualityTierId,
  buildQualityTierDisplay,
  getResultQualityTier,
} from "./qualityTierGrouping";

function makeResult(
  Title: string,
  Seeders: number,
  Size: number,
  IndexerId = "idx"
): JackettSearchResult {
  return {
    Title,
    Link: `magnet:?xt=urn:btih:${Title.slice(0, 8)}`,
    InfoHash: null,
    Seeders,
    Leechers: 1,
    Size,
    IndexerId,
    Year: 2024,
    Details: `https://example.com/${encodeURIComponent(Title)}`,
  };
}

describe("qualityTierGrouping", () => {
  it("classifies results into 2160p, 1080p, 720p, and other tiers", () => {
    expect(
      getResultQualityTier(makeResult("Movie.2024.2160p.WEB-DL", 10, 100))
    ).toBe("2160p");
    expect(
      getResultQualityTier(makeResult("Movie.2024.1080p.BluRay", 10, 100))
    ).toBe("1080p");
    expect(
      getResultQualityTier(makeResult("Movie.2024.720p.HDTV", 10, 100))
    ).toBe("720p");
    expect(getResultQualityTier(makeResult("Book.EPUB", 10, 100))).toBe(
      "other"
    );
  });

  it("groups results by tier preserving sort order within tiers and computing summaries", () => {
    const r1 = makeResult("Movie.1080p.A", 50, 2_000_000_000);
    const r2 = makeResult("Movie.2160p.A", 120, 10_000_000_000);
    const r3 = makeResult("Movie.1080p.B", 20, 4_000_000_000);
    const r4 = makeResult("Album.FLAC", 5, 500_000_000);

    const { displayRows, visibleResults } = buildQualityTierDisplay(
      [r1, r2, r3, r4],
      new Set<QualityTierId>()
    );

    expect(visibleResults.map((r) => r.Title)).toEqual([
      "Movie.2160p.A",
      "Movie.1080p.A",
      "Movie.1080p.B",
      "Album.FLAC",
    ]);

    const headers = displayRows.filter((row) => row.kind === "tier-header");
    expect(headers).toHaveLength(3);
    expect(headers[0]).toMatchObject({
      tier: "2160p",
      count: 1,
      topSeeders: 120,
    });
    expect(headers[1]).toMatchObject({
      tier: "1080p",
      count: 2,
      topSeeders: 50,
      minBytes: 2_000_000_000,
      maxBytes: 4_000_000_000,
    });
    expect(headers[2]).toMatchObject({
      tier: "other",
      count: 1,
      topSeeders: 5,
    });
  });

  it("omits result rows for collapsed tiers while keeping the tier header", () => {
    const r1 = makeResult("Movie.2160p.A", 120, 10_000_000_000);
    const r2 = makeResult("Movie.1080p.A", 50, 2_000_000_000);

    const { displayRows, visibleResults } = buildQualityTierDisplay(
      [r1, r2],
      new Set<QualityTierId>(["2160p"])
    );

    expect(visibleResults.map((r) => r.Title)).toEqual(["Movie.1080p.A"]);
    expect(displayRows.map((row) => row.kind)).toEqual([
      "tier-header",
      "tier-header",
      "result",
    ]);
    expect(displayRows[0]).toMatchObject({ tier: "2160p", collapsed: true });
    expect(displayRows[2]).toMatchObject({ resultIndex: 0 });
  });
});
