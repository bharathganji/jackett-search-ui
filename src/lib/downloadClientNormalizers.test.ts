import { describe, expect, it } from "vitest";

import {
  boolOrNull,
  finiteOrNull,
  finiteOrZero,
  isDownloadClientType,
  nonNegativeFiniteOrNull,
  normalizeDownloadClientInfo,
  normalizeDownloadTorrentItem,
  normalizeStringArray,
  normalizeStringMap,
  normalizeTorrentState,
} from "./downloadClientNormalizers";

describe("downloadClientNormalizers", () => {
  it("normalizes primitive helpers", () => {
    expect(isDownloadClientType("qbittorrent")).toBe(true);
    expect(isDownloadClientType("transmission")).toBe(true);
    expect(isDownloadClientType("deluge")).toBe(false);

    expect(normalizeStringArray(["a", "", "  ", 42, "b"])).toEqual(["a", "b"]);
    expect(normalizeStringArray(null)).toEqual([]);

    expect(normalizeStringMap({ movies: "/data/movies", bad: 123 })).toEqual({
      movies: "/data/movies",
    });
    expect(normalizeStringMap([])).toEqual({});

    expect(normalizeTorrentState("seeding")).toBe("seeding");
    expect(normalizeTorrentState("bogus")).toBe("unknown");

    expect(nonNegativeFiniteOrNull(0)).toBe(0);
    expect(nonNegativeFiniteOrNull(-1)).toBeNull();
    expect(finiteOrNull(-2)).toBe(-2);
    expect(finiteOrNull(Number.NaN)).toBeNull();
    expect(boolOrNull(true)).toBe(true);
    expect(boolOrNull("true")).toBeNull();
    expect(finiteOrZero(5)).toBe(5);
    expect(finiteOrZero("x")).toBe(0);
  });

  it("normalizes download client info including free_space_bytes", () => {
    const client = normalizeDownloadClientInfo({
      id: "qb-1",
      type: "qbittorrent",
      name: "qBittorrent",
      categories: ["tv", "movies"],
      free_space_bytes: 50_000_000_000,
      default_category: " tv ",
      default_save_path: " /downloads ",
      supports_tags: true,
    });
    expect(client.free_space_bytes).toBe(50_000_000_000);
    expect(client.default_category).toBe("tv");
    expect(client.default_save_path).toBe("/downloads");
    expect(client.supports_categories).toBe(true);
    expect(client.supports_tags).toBe(true);
  });

  it("normalizes torrent items with piece flags and limits", () => {
    const item = normalizeDownloadTorrentItem({
      info_hash: "  ABCDEF1234  ",
      name: "Ubuntu.iso",
      state: "downloading",
      progress: 1.5,
      size: 1024,
      download_speed: 500,
      upload_speed: 100,
      seeding_time: 7200,
      sequential_download: true,
      first_last_piece_prio: false,
      ratio_limit: 2.0,
      seeding_time_limit: 4320,
      download_limit: 5_242_880,
      upload_limit: 1_048_576,
    });
    expect(item.info_hash).toBe("abcdef1234");
    expect(item.progress).toBe(1);
    expect(item.seeding_time).toBe(7200);
    expect(item.sequential_download).toBe(true);
    expect(item.first_last_piece_prio).toBe(false);
    expect(item.ratio_limit).toBe(2.0);
    expect(item.seeding_time_limit).toBe(4320);
    expect(item.download_limit).toBe(5_242_880);
    expect(item.upload_limit).toBe(1_048_576);
  });
});
