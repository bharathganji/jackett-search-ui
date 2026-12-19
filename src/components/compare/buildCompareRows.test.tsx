import { describe, expect, it, vi } from "vitest";

import { computeCompareWinners } from "@/lib/compareUtils";
import { BUILT_IN_QUALITY_PROFILES } from "@/lib/qualityProfiles";
import type { JackettSearchResult } from "@/types/search";

import { buildCompareRows } from "./buildCompareRows";

function makeItem(title: string, seeders: number): JackettSearchResult {
  return {
    Title: title,
    IndexerId: "tracker-a",
    Link: "https://example.com/a.torrent",
    Details: "https://example.com/details",
    Size: 8 * 1024 ** 3,
    Seeders: seeders,
    Leechers: 2,
    InfoHash: `h-${seeders}`,
    Year: 2024,
    DownloadVolumeFactor: 0,
  };
}

describe("buildCompareRows", () => {
  it("builds comparison rows including profileScore when activeQualityProfile is provided", () => {
    const a = makeItem("Movie.2024.2160p.BluRay.HEVC-GRP", 50);
    const b = makeItem("Movie.2024.720p.WEBRip.x264-OTH", 10);
    const profile = BUILT_IN_QUALITY_PROFILES[0]!;
    const winners = computeCompareWinners([a, b], profile);

    const rows = buildCompareRows({
      activeItems: [a, b],
      resolvedColumns: [
        { key: "a", base: a, mirrors: [a], mirrorIndex: 0, active: a },
        { key: "b", base: b, mirrors: [b], mirrorIndex: 0, active: b },
      ],
      winners,
      activeQualityProfile: profile,
      profileScores: [82, 40],
      onSelectMirror: vi.fn(),
    });

    expect(rows[0]?.id).toBe("profileScore");
    expect(rows.some((r) => r.id === "files")).toBe(true);
    expect(rows.some((r) => r.id === "indexer")).toBe(true);
  });
});
