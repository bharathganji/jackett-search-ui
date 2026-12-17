import { describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import {
  getResultMirrors,
  mergeGroupedResults,
  promoteMatchingMirror,
  rankMirrors,
} from "./mirrorGrouping";

function makeResult(
  overrides: Partial<JackettSearchResult> = {}
): JackettSearchResult {
  return {
    Title: "Dune.Part.Two.2024.2160p.BluRay.REMUX.DV.HDR.HEVC-GROUP",
    IndexerId: "tracker-a",
    Size: 50_000_000_000,
    Seeders: 50,
    Leechers: 10,
    Year: 2024,
    MagnetUri: "magnet:?xt=urn:btih:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    Link: "https://tracker-a.example/download/1.torrent",
    Details: "https://tracker-a.example/details/1",
    InfoHash: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    ...overrides,
  };
}

describe("mirrorGrouping", () => {
  it("groups results by case-insensitive InfoHash and ranks Freeleech then Seeders", () => {
    const a = makeResult({
      IndexerId: "tracker-a",
      Seeders: 120,
      DownloadVolumeFactor: 1,
      InfoHash: "ABCD1234",
    });
    const b = makeResult({
      IndexerId: "tracker-b",
      Seeders: 25,
      DownloadVolumeFactor: 0,
      InfoHash: "abcd1234",
      Link: "https://tracker-b.example/download/2.torrent",
      Details: "https://tracker-b.example/details/2",
    });
    const c = makeResult({
      IndexerId: "tracker-c",
      Seeders: 200,
      DownloadVolumeFactor: 0,
      InfoHash: "abcd1234",
      Link: "https://tracker-c.example/download/3.torrent",
      Details: "https://tracker-c.example/details/3",
    });

    const grouped = mergeGroupedResults([], [a, b, c]);
    expect(grouped).toHaveLength(1);
    const primary = grouped[0]!;
    expect(primary.IndexerId).toBe("tracker-c");
    expect(primary.mirrors).toHaveLength(3);
    expect(primary.mirrors?.map((m) => m.IndexerId)).toEqual([
      "tracker-c",
      "tracker-b",
      "tracker-a",
    ]);
  });

  it("merges streamed batches into existing groups without duplicating mirrors", () => {
    const first = makeResult({
      IndexerId: "tracker-a",
      Seeders: 40,
      InfoHash: "hash1",
    });
    const batch1 = mergeGroupedResults([], [first]);

    const duplicate = makeResult({
      IndexerId: "tracker-a",
      Seeders: 40,
      InfoHash: "hash1",
    });
    const secondMirror = makeResult({
      IndexerId: "tracker-b",
      Seeders: 80,
      InfoHash: "HASH1",
      Link: "https://tracker-b.example/dl/1.torrent",
    });

    const batch2 = mergeGroupedResults(batch1, [duplicate, secondMirror]);
    expect(batch2).toHaveLength(1);
    expect(batch2[0]!.IndexerId).toBe("tracker-b");
    expect(getResultMirrors(batch2[0]!)).toHaveLength(2);
  });

  it("uses conservative hashless fallback: merges identical release within 1% size", () => {
    const a = makeResult({
      InfoHash: null,
      IndexerId: "tracker-a",
      Title: "Arrival.2016.1080p.BluRay.x264-SPARKS",
      Size: 10_000_000_000,
      Seeders: 30,
    });
    const b = makeResult({
      InfoHash: null,
      IndexerId: "tracker-b",
      Title: "Arrival 2016 1080p BluRay x264-SPARKS",
      Size: 10_050_000_000, // 0.5% diff
      Seeders: 90,
      Link: "https://tracker-b.example/dl/arrival.torrent",
    });

    const grouped = mergeGroupedResults([], [a, b]);
    expect(grouped).toHaveLength(1);
    expect(grouped[0]!.IndexerId).toBe("tracker-b");
    expect(grouped[0]!.mirrors).toHaveLength(2);
  });

  it("never merges hashless items with different resolution, codec, year, or >1% size diff", () => {
    const base = makeResult({
      InfoHash: null,
      IndexerId: "tracker-a",
      Title: "Arrival.2016.1080p.BluRay.x264-SPARKS",
      Size: 10_000_000_000,
    });
    const diffRes = makeResult({
      InfoHash: null,
      IndexerId: "tracker-b",
      Title: "Arrival.2016.2160p.BluRay.x264-SPARKS",
      Size: 10_000_000_000,
    });
    const diffCodec = makeResult({
      InfoHash: null,
      IndexerId: "tracker-c",
      Title: "Arrival.2016.1080p.BluRay.HEVC-SPARKS",
      Size: 10_000_000_000,
    });
    const diffSize = makeResult({
      InfoHash: null,
      IndexerId: "tracker-d",
      Title: "Arrival.2016.1080p.BluRay.x264-SPARKS",
      Size: 10_500_000_000, // 5% diff
    });

    const grouped = mergeGroupedResults(
      [],
      [base, diffRes, diffCodec, diffSize]
    );
    expect(grouped).toHaveLength(4);
  });

  it("promotes the best matching mirror when indexer or freeleech filters are active", () => {
    const a = makeResult({
      IndexerId: "tracker-a",
      Seeders: 200,
      DownloadVolumeFactor: 1,
      InfoHash: "samehash",
    });
    const b = makeResult({
      IndexerId: "tracker-b",
      Seeders: 40,
      DownloadVolumeFactor: 0,
      InfoHash: "samehash",
      Link: "https://tracker-b.example/dl.torrent",
    });
    const grouped = mergeGroupedResults([], [a, b])[0]!;
    // Primary is tracker-b (Freeleech)
    expect(grouped.IndexerId).toBe("tracker-b");

    // Filtering by tracker-a promotes tracker-a while preserving full mirrors array
    const promotedA = promoteMatchingMirror(grouped, ["tracker-a"], false);
    expect(promotedA).not.toBeNull();
    expect(promotedA!.IndexerId).toBe("tracker-a");
    expect(promotedA!.mirrors).toHaveLength(2);

    // Filtering by tracker-a + freeleechOnly returns null since tracker-a is not freeleech
    const none = promoteMatchingMirror(grouped, ["tracker-a"], true);
    expect(none).toBeNull();

    // Filtering by freeleechOnly keeps tracker-b
    const fl = promoteMatchingMirror(grouped, [], true);
    expect(fl?.IndexerId).toBe("tracker-b");
  });

  it("ranks mirrors by lower DownloadVolumeFactor and higher UploadVolumeFactor on ties", () => {
    const halfDl = makeResult({
      IndexerId: "half",
      Seeders: 50,
      DownloadVolumeFactor: 0.5,
      UploadVolumeFactor: 1,
    });
    const fullDlDoubleUl = makeResult({
      IndexerId: "double-ul",
      Seeders: 50,
      DownloadVolumeFactor: 1,
      UploadVolumeFactor: 2,
    });
    const fullDlNormalUl = makeResult({
      IndexerId: "normal",
      Seeders: 50,
      DownloadVolumeFactor: 1,
      UploadVolumeFactor: 1,
    });

    const ranked = rankMirrors([fullDlNormalUl, fullDlDoubleUl, halfDl]);
    expect(ranked.map((r) => r.IndexerId)).toEqual([
      "half",
      "double-ul",
      "normal",
    ]);
  });
});
