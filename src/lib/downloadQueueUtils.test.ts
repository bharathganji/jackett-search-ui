import { afterEach, describe, expect, it, vi } from "vitest";

import type { DownloadTorrentItem } from "@/lib/downloadClientApi";
import {
  areTorrentItemsEqual,
  countQueueTabs,
  filterAndSortQueueTorrents,
  formatTransferSpeed,
  stabilizeTorrentList,
} from "@/lib/downloadQueueUtils";
import { setDownloadSpeedLimit } from "@/lib/downloadSpeedLimitApi";

function makeTorrent(
  overrides: Partial<DownloadTorrentItem> = {}
): DownloadTorrentItem {
  return {
    info_hash: "aaaa1111",
    name: "Ubuntu 24.04 ISO",
    state: "downloading",
    progress: 0.5,
    size: 4_000_000_000,
    download_speed: 2_500_000,
    upload_speed: 100_000,
    eta: 120,
    category: "linux",
    tags: ["iso"],
    save_path: "/downloads",
    ratio: 0.4,
    num_seeds: 12,
    num_leechs: 3,
    added_on: 1700000100,
    error_message: null,
    ...overrides,
  };
}

describe("downloadQueueUtils & speedLimitApi", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("formats transfer speeds across B/s, KB/s, and MB/s", () => {
    expect(formatTransferSpeed(0)).toBe("0 B/s");
    expect(formatTransferSpeed(512)).toBe("512 B/s");
    expect(formatTransferSpeed(10 * 1024)).toBe("10 KB/s");
    expect(formatTransferSpeed(5.5 * 1024 ** 2)).toBe("5.5 MB/s");
  });

  it("detects telemetry changes in areTorrentItemsEqual and stabilizes unchanged items", () => {
    const a = makeTorrent();
    const b = makeTorrent();
    expect(areTorrentItemsEqual(a, b)).toBe(true);
    expect(areTorrentItemsEqual(a, makeTorrent({ ratio: 1.2 }))).toBe(false);
    expect(
      areTorrentItemsEqual(a, makeTorrent({ error_message: "Disk full" }))
    ).toBe(false);

    const prev = [a];
    expect(stabilizeTorrentList(prev, [b])).toBe(prev);
  });

  it("counts all 5 tabs including Error and filters/sorts queue items", () => {
    const items: DownloadTorrentItem[] = [
      makeTorrent({
        info_hash: "1",
        name: "Bravo",
        state: "downloading",
        progress: 0.2,
        download_speed: 5_000_000,
        size: 1000,
        ratio: 0.1,
        added_on: 100,
      }),
      makeTorrent({
        info_hash: "2",
        name: "Alpha",
        state: "seeding",
        progress: 1,
        download_speed: 0,
        upload_speed: 200_000,
        size: 5000,
        ratio: 2.5,
        added_on: 300,
      }),
      makeTorrent({
        info_hash: "3",
        name: "Charlie",
        state: "error",
        progress: 0.6,
        download_speed: 0,
        size: 3000,
        ratio: 0.5,
        added_on: 200,
        error_message: "Tracker timeout",
      }),
    ];

    expect(countQueueTabs(items)).toEqual({
      all: 3,
      downloading: 1,
      seeding: 1,
      paused: 0,
      error: 1,
    });

    expect(
      filterAndSortQueueTorrents(items, "error", "", "added_desc").map(
        (t) => t.info_hash
      )
    ).toEqual(["3"]);

    expect(
      filterAndSortQueueTorrents(items, "all", "alpha", "added_desc").map(
        (t) => t.info_hash
      )
    ).toEqual(["2"]);

    expect(
      filterAndSortQueueTorrents(items, "all", "", "name_asc").map(
        (t) => t.name
      )
    ).toEqual(["Alpha", "Bravo", "Charlie"]);

    expect(
      filterAndSortQueueTorrents(items, "all", "", "speed_desc")[0]?.info_hash
    ).toBe("1");
    expect(
      filterAndSortQueueTorrents(items, "all", "", "ratio_desc")[0]?.info_hash
    ).toBe("2");
    expect(
      filterAndSortQueueTorrents(items, "all", "", "size_desc")[0]?.info_hash
    ).toBe("2");
    expect(
      filterAndSortQueueTorrents(items, "all", "", "progress_desc")[0]
        ?.info_hash
    ).toBe("2");
  });

  it("calls POST /api/downloads/speed-limit", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ client_id: "qb-main", alt_speed_enabled: true }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const res = await setDownloadSpeedLimit({
      client_id: "qb-main",
      alt_speed_enabled: true,
    });
    expect(res).toEqual({ client_id: "qb-main", alt_speed_enabled: true });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/downloads/speed-limit"),
      expect.objectContaining({ method: "POST" })
    );
  });
});
