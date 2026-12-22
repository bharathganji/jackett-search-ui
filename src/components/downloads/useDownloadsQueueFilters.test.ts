import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { DownloadClientInfo, DownloadTorrentItem } from "@/lib/api";

import { useDownloadsQueueFilters } from "./useDownloadsQueueFilters";

const client: DownloadClientInfo = {
  id: "qbt",
  name: "qBittorrent",
  type: "qbittorrent",
  configured: true,
  reachable: true,
  categories: ["movies"],
  category_save_paths: {},
  available_tags: ["4k"],
  default_save_path: "/downloads",
  default_category: null,
  default_tags: [],
  default_paused: false,
  supports_categories: true,
  supports_tags: true,
  supports_paused: true,
  supports_save_path: true,
};

const torrents: DownloadTorrentItem[] = [
  {
    info_hash: "aaa",
    name: "Dune 2160p",
    size: 1000,
    progress: 0.5,
    state: "downloading",
    download_speed: 100,
    upload_speed: 0,
    eta: 60,
    ratio: 0,
    category: "movies",
    tags: ["4k"],
    save_path: "/downloads",
    added_on: 200,
  },
  {
    info_hash: "bbb",
    name: "Ubuntu ISO",
    size: 2000,
    progress: 1,
    state: "seeding",
    download_speed: 0,
    upload_speed: 50,
    eta: 0,
    ratio: 2,
    category: "",
    tags: [],
    save_path: "/downloads",
    added_on: 100,
  },
];

describe("useDownloadsQueueFilters", () => {
  it("filters torrents by tab, search, category, and resets when closed", () => {
    const { result, rerender } = renderHook(
      ({ open }: { open: boolean }) =>
        useDownloadsQueueFilters({
          open,
          clientName: "qBittorrent",
          activeClient: client,
          selectedClientId: "qbt",
          torrents,
        }),
      { initialProps: { open: true } }
    );

    expect(result.current.visibleTorrents).toHaveLength(2);
    expect(result.current.hasActiveFilters).toBe(false);

    act(() => {
      result.current.setQueueSearch("dune");
      result.current.setSelectedCategory("movies");
    });

    expect(result.current.visibleTorrents).toHaveLength(1);
    expect(result.current.visibleTorrents[0]?.info_hash).toBe("aaa");
    expect(result.current.hasActiveFilters).toBe(true);

    rerender({ open: false });
    expect(result.current.queueSearch).toBe("");
    expect(result.current.selectedCategory).toBe("");
    expect(result.current.hasActiveFilters).toBe(false);
  });
});
