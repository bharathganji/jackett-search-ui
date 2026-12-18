import { describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import {
  MirrorGroupIndex,
  createIncrementalMirrorGrouper,
  createMirrorGroupIndex,
  getResultMirrors,
  matchesMirrorCriteria,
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

  it("preserves exact object references for untouched multi-mirror groups across batches", () => {
    const grouper = createIncrementalMirrorGrouper();
    const g1a = makeResult({
      InfoHash: "group-1",
      IndexerId: "tracker-a",
      Seeders: 40,
      Link: "https://a.example/1.torrent",
    });
    const g1b = makeResult({
      InfoHash: "group-1",
      IndexerId: "tracker-b",
      Seeders: 90,
      Link: "https://b.example/1.torrent",
    });
    const g2a = makeResult({
      InfoHash: "group-2",
      IndexerId: "tracker-a",
      Seeders: 30,
      Link: "https://a.example/2.torrent",
    });

    const batch1 = grouper.addBatch([g1a, g1b, g2a]);
    expect(batch1).toHaveLength(2);
    expect(batch1[0]!.mirrors).toHaveLength(2);

    // Batch 2 adds a duplicate to group-1, a new mirror to group-2, and a brand-new group-3
    const g1Dup = makeResult({
      InfoHash: "group-1",
      IndexerId: "tracker-a",
      Seeders: 40,
      Link: "https://a.example/1.torrent",
    });
    const g2b = makeResult({
      InfoHash: "group-2",
      IndexerId: "tracker-c",
      Seeders: 150,
      DownloadVolumeFactor: 0,
      Link: "https://c.example/2.torrent",
    });
    const g3a = makeResult({
      InfoHash: "group-3",
      IndexerId: "tracker-d",
      Seeders: 10,
      Link: "https://d.example/3.torrent",
    });

    const batch2 = grouper.addBatch([g1Dup, g2b, g3a]);
    expect(batch2).toHaveLength(3);
    // Untouched multi-mirror group keeps exact reference (prev[0] === next[0])
    expect(batch2[0]).toBe(batch1[0]);
    // Modified group allocates a fresh object without mutating prior committed object
    expect(batch2[1]).not.toBe(batch1[1]);
    expect(batch2[1]!.IndexerId).toBe("tracker-c");
    expect(batch2[1]!.mirrors).toHaveLength(2);
    expect(batch1[1]!.mirrors).toBeUndefined();
    // Duplicate-only batch returns exact same snapshot reference
    const batch3 = grouper.addBatch([g1Dup]);
    expect(batch3).toBe(batch2);
  });

  it("supports pre-built ReadonlySet in promoteMatchingMirror with identical results to string[]", () => {
    const a = makeResult({
      IndexerId: "tracker-a",
      Seeders: 200,
      DownloadVolumeFactor: 1,
      InfoHash: "set-hash",
    });
    const b = makeResult({
      IndexerId: "tracker-b",
      Seeders: 40,
      DownloadVolumeFactor: 0,
      InfoHash: "set-hash",
      Link: "https://tracker-b.example/dl.torrent",
    });
    const grouped = mergeGroupedResults([], [a, b])[0]!;

    const fromArray = promoteMatchingMirror(grouped, ["tracker-a"], false);
    const fromSet = promoteMatchingMirror(
      grouped,
      new Set(["tracker-a"]),
      false
    );
    expect(fromSet).toEqual(fromArray);
    expect(fromSet?.IndexerId).toBe("tracker-a");

    // Primary already matches -> preserves object reference
    const sameRef = promoteMatchingMirror(
      grouped,
      new Set(["tracker-b"]),
      true
    );
    expect(sameRef).toBe(grouped);

    // No matching freeleech mirror on tracker-a
    expect(
      promoteMatchingMirror(grouped, new Set(["tracker-a"]), true)
    ).toBeNull();
  });

  it("merges a hashed release followed by a matching hashless release into one ranked group", () => {
    const index = createMirrorGroupIndex();
    const hashed = makeResult({
      Title: "Arrival.2016.1080p.BluRay.x264-SPARKS",
      IndexerId: "tracker-hashed",
      Size: 10_000_000_000,
      Seeders: 40,
      DownloadVolumeFactor: 1,
      InfoHash: "ABCDEF1234567890",
      Link: "https://hashed.example/1.torrent",
      Details: "https://hashed.example/details/1",
    });
    const hashless = makeResult({
      Title: "Arrival 2016 1080p BluRay x264-SPARKS",
      IndexerId: "tracker-hashless",
      Size: 10_040_000_000, // 0.4% diff
      Seeders: 120,
      DownloadVolumeFactor: 0,
      InfoHash: null,
      MagnetUri: null,
      Link: "https://hashless.example/1.torrent",
      Details: "https://hashless.example/details/1",
    });

    const batch1 = index.addBatch([hashed]);
    expect(batch1).toHaveLength(1);

    const batch2 = index.addBatch([hashless]);
    expect(batch2).toHaveLength(1);
    expect(batch2[0]!.IndexerId).toBe("tracker-hashless");
    expect(batch2[0]!.mirrors).toHaveLength(2);
    expect(batch2[0]!.mirrors?.map((m) => m.IndexerId)).toEqual([
      "tracker-hashless",
      "tracker-hashed",
    ]);
  });

  it("merges a hashless release followed by a matching hashed release, promotes its InfoHash, and merges a third hashed offer", () => {
    const index = new MirrorGroupIndex();
    const hashless = makeResult({
      Title: "Arrival 2016 1080p BluRay x264-SPARKS",
      IndexerId: "tracker-hashless",
      Size: 10_000_000_000,
      Seeders: 25,
      DownloadVolumeFactor: 1,
      InfoHash: null,
      MagnetUri: null,
      Link: "https://hashless.example/1.torrent",
      Details: "https://hashless.example/details/1",
    });
    const hashed1 = makeResult({
      Title: "Arrival.2016.1080p.BluRay.x264-SPARKS",
      IndexerId: "tracker-hashed-1",
      Size: 10_050_000_000, // 0.5% diff
      Seeders: 80,
      DownloadVolumeFactor: 1,
      InfoHash: "DEADBEEF1234",
      Link: "https://hashed1.example/1.torrent",
      Details: "https://hashed1.example/details/1",
    });
    // Third offer has a slightly different title/size but matches via promoted InfoHash in O(1)
    const hashed2 = makeResult({
      Title: "Arrival (2016) 1080p BluRay x264 SPARKS [Reupload]",
      IndexerId: "tracker-hashed-2",
      Size: 9_000_000_000,
      Seeders: 200,
      DownloadVolumeFactor: 0,
      InfoHash: "deadbeef1234",
      Link: "https://hashed2.example/1.torrent",
      Details: "https://hashed2.example/details/1",
    });

    const b1 = index.addBatch([hashless]);
    expect(b1).toHaveLength(1);

    const b2 = index.addBatch([hashed1]);
    expect(b2).toHaveLength(1);
    expect(b2[0]!.mirrors).toHaveLength(2);

    const b3 = index.addBatch([hashed2]);
    expect(b3).toHaveLength(1);
    expect(b3[0]!.IndexerId).toBe("tracker-hashed-2");
    expect(b3[0]!.mirrors).toHaveLength(3);
  });

  it("never merges two releases with identical titles and sizes within 1% when their non-empty InfoHash values differ", () => {
    const a = makeResult({
      Title: "Arrival.2016.1080p.BluRay.x264-SPARKS",
      IndexerId: "tracker-a",
      Size: 10_000_000_000,
      InfoHash: "1111111111111111",
      Link: "https://a.example/1.torrent",
    });
    const b = makeResult({
      Title: "Arrival.2016.1080p.BluRay.x264-SPARKS",
      IndexerId: "tracker-b",
      Size: 10_010_000_000, // 0.1% diff
      InfoHash: "2222222222222222",
      Link: "https://b.example/1.torrent",
    });

    const grouped = mergeGroupedResults([], [a, b]);
    expect(grouped).toHaveLength(2);
    expect(grouped[0]!.InfoHash).toBe("1111111111111111");
    expect(grouped[1]!.InfoHash).toBe("2222222222222222");
  });

  it("ranks alive mirrors ahead of dead mirrors even when the dead mirror is Freeleech", () => {
    const deadFreeleech = makeResult({
      IndexerId: "dead-fl",
      Seeders: 0,
      DownloadVolumeFactor: 0,
      InfoHash: "alivehash",
    });
    const aliveNormal = makeResult({
      IndexerId: "alive-normal",
      Seeders: 15,
      DownloadVolumeFactor: 1,
      InfoHash: "alivehash",
      Link: "https://alive-normal.example/1.torrent",
    });

    const grouped = mergeGroupedResults([], [deadFreeleech, aliveNormal]);
    expect(grouped).toHaveLength(1);
    expect(grouped[0]!.IndexerId).toBe("alive-normal");
    expect(grouped[0]!.mirrors?.map((m) => m.IndexerId)).toEqual([
      "alive-normal",
      "dead-fl",
    ]);

    // Among two alive mirrors, Freeleech still wins over higher seeders
    const aliveFl = makeResult({
      IndexerId: "alive-fl",
      Seeders: 5,
      DownloadVolumeFactor: 0,
      InfoHash: "alivehash",
      Link: "https://alive-fl.example/1.torrent",
    });
    const ranked = rankMirrors([aliveNormal, deadFreeleech, aliveFl]);
    expect(ranked.map((m) => m.IndexerId)).toEqual([
      "alive-fl",
      "alive-normal",
      "dead-fl",
    ]);
  });

  it("evaluates hideDead, minSeeders, and trackerType conjunctively in matchesMirrorCriteria and promoteMatchingMirror", () => {
    const privLow = makeResult({
      IndexerId: "priv",
      Seeders: 10,
      DownloadVolumeFactor: 0,
      TrackerType: "semi-private",
      InfoHash: "conjhash",
    });
    const pubHigh = makeResult({
      IndexerId: "pub",
      Seeders: 100,
      DownloadVolumeFactor: 1,
      TrackerType: "public",
      InfoHash: "conjhash",
      Link: "https://pub.example/1.torrent",
    });

    const grouped = mergeGroupedResults([], [privLow, pubHigh])[0]!;
    expect(grouped.IndexerId).toBe("priv");

    expect(
      matchesMirrorCriteria(privLow, {
        trackerType: "private",
        freeleechOnly: true,
      })
    ).toBe(true);
    expect(
      matchesMirrorCriteria(pubHigh, { minSeeders: 50, trackerType: "public" })
    ).toBe(true);

    const promotedHigh = promoteMatchingMirror(grouped, [], false, {
      minSeeders: 50,
    });
    expect(promotedHigh?.IndexerId).toBe("pub");

    const promotedPub = promoteMatchingMirror(grouped, [], false, {
      trackerType: "public",
    });
    expect(promotedPub?.IndexerId).toBe("pub");

    // Conjunctive conflict: neither mirror is both freeleech and >= 50 seeders
    expect(
      promoteMatchingMirror(grouped, [], true, { minSeeders: 50 })
    ).toBeNull();
  });
});
