import { describe, expect, it } from "vitest";

import type { DownloadTorrentItem } from "@/lib/api";

import { computeLiveStatusBadge } from "./liveStatusBadge";

function makeTorrent(
  overrides: Partial<DownloadTorrentItem> = {}
): DownloadTorrentItem {
  return {
    info_hash: "abc123",
    name: "Ubuntu ISO",
    state: "downloading",
    progress: 0.5,
    size: 1024,
    download_speed: 100,
    upload_speed: 0,
    eta: 10,
    category: null,
    save_path: null,
    tags: [],
    ...overrides,
  };
}

describe("computeLiveStatusBadge", () => {
  it("formats downloading, seeding, paused, queued, and fallback states", () => {
    expect(
      computeLiveStatusBadge(
        makeTorrent({ state: "downloading", progress: 0.42 })
      )
    ).toEqual({
      label: "Downloading 42%",
      tone: "info",
      title: "Ubuntu ISO — Downloading (42%)",
    });
    expect(
      computeLiveStatusBadge(makeTorrent({ state: "seeding", progress: 1 }))
    ).toEqual({
      label: "Seeding",
      tone: "success",
      title: "Ubuntu ISO — Seeding (100%)",
    });
    expect(
      computeLiveStatusBadge(makeTorrent({ state: "paused", progress: 0.5 }))
    ).toEqual({
      label: "Paused 50%",
      tone: "muted",
      title: "Ubuntu ISO — Paused (50%)",
    });
    expect(
      computeLiveStatusBadge(makeTorrent({ state: "paused", progress: 1 }))
    ).toEqual({
      label: "Paused",
      tone: "muted",
      title: "Ubuntu ISO — Paused (100%)",
    });
    expect(
      computeLiveStatusBadge(makeTorrent({ state: "queued", progress: 0 }))
    ).toEqual({
      label: "Queued",
      tone: "muted",
      title: "Ubuntu ISO — Queued (0%)",
    });
    expect(
      computeLiveStatusBadge(makeTorrent({ state: "error", progress: 0.25 }))
    ).toEqual({
      label: "In Client",
      tone: "muted",
      title: "Ubuntu ISO — error (25%)",
    });
  });
});
