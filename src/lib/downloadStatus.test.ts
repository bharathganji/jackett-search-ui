import { describe, expect, it } from "vitest";

import type { DownloadTorrentItem } from "@/lib/api";

import {
  computeLiveStatusBadge,
  getLiveDownloadStatus,
  resolveLiveDownloadStatus,
} from "./downloadStatus";

function makeTorrent(
  overrides: Partial<DownloadTorrentItem>
): DownloadTorrentItem {
  return {
    info_hash: "abc123",
    name: "Ubuntu.24.04.LTS.iso",
    state: "downloading",
    progress: 0.42,
    size: 1024,
    download_speed: 500,
    upload_speed: 0,
    eta: 120,
    category: null,
    tags: [],
    save_path: null,
    ...overrides,
  };
}

describe("downloadStatus", () => {
  it("computes live status badges for all torrent states", () => {
    expect(
      computeLiveStatusBadge(
        makeTorrent({ state: "downloading", progress: 0.426 })
      )
    ).toEqual({
      label: "Downloading 43%",
      tone: "info",
      title: "Ubuntu.24.04.LTS.iso — Downloading (43%)",
    });

    expect(
      computeLiveStatusBadge(makeTorrent({ state: "checking", progress: 0.1 }))
    ).toMatchObject({ label: "Downloading 10%", tone: "info" });

    expect(
      computeLiveStatusBadge(makeTorrent({ state: "seeding", progress: 1 }))
    ).toMatchObject({ label: "Seeding", tone: "success" });

    expect(
      computeLiveStatusBadge(makeTorrent({ state: "paused", progress: 0.5 }))
    ).toMatchObject({ label: "Paused 50%", tone: "muted" });

    expect(
      computeLiveStatusBadge(makeTorrent({ state: "paused", progress: 1 }))
    ).toMatchObject({ label: "Paused", tone: "muted" });

    expect(
      computeLiveStatusBadge(makeTorrent({ state: "queued", progress: 0 }))
    ).toMatchObject({ label: "Queued", tone: "muted" });

    expect(
      computeLiveStatusBadge(makeTorrent({ state: "error", progress: 0.25 }))
    ).toMatchObject({ label: "In Client", tone: "muted" });
  });

  it("looks up normalized InfoHash in liveStatusByHash and handles missing hashes", () => {
    const map = new Map<string, DownloadTorrentItem>([
      ["abc123", makeTorrent({ state: "seeding", progress: 1 })],
    ]);

    expect(getLiveDownloadStatus({ InfoHash: "  ABC123  " }, map)?.label).toBe(
      "Seeding"
    );
    expect(getLiveDownloadStatus({ InfoHash: "unknown" }, map)).toBeNull();
    expect(getLiveDownloadStatus({ InfoHash: "" }, map)).toBeNull();
    expect(getLiveDownloadStatus({ InfoHash: "abc123" }, undefined)).toBeNull();
  });

  it("prefers liveBadgeByHash in resolveLiveDownloadStatus and falls back to liveStatusByHash", () => {
    const badgeMap = new Map([
      [
        "abc123",
        { label: "Seeding", tone: "success" as const, title: "Seeding" },
      ],
    ]);
    const statusMap = new Map<string, DownloadTorrentItem>([
      ["abc123", makeTorrent({ state: "downloading", progress: 0.25 })],
    ]);

    expect(
      resolveLiveDownloadStatus({ InfoHash: "ABC123" }, badgeMap, statusMap)
        ?.label
    ).toBe("Seeding");
    expect(
      resolveLiveDownloadStatus({ InfoHash: "ABC123" }, undefined, statusMap)
        ?.label
    ).toBe("Downloading 25%");
    expect(
      resolveLiveDownloadStatus({ InfoHash: "missing" }, badgeMap, statusMap)
    ).toBeNull();
  });
});
