import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { DownloadTorrentItem } from "@/lib/api";

import { DownloadsQueueDrawer } from "./DownloadsQueueDrawer";

const sampleTorrents: DownloadTorrentItem[] = [
  {
    info_hash: "aaa111",
    name: "Dune.Part.Two.2024.2160p.WEB-DL.HEVC-NTb",
    state: "downloading",
    progress: 0.45,
    size: 12 * 1024 ** 3,
    download_speed: 5 * 1024 ** 2,
    upload_speed: 100 * 1024,
    eta: 900,
    category: "movies",
    tags: ["jackett", "4k"],
    save_path: "/downloads/movies",
  },
  {
    info_hash: "bbb222",
    name: "Severance.S02.1080p.WEB-DL.HEVC-NTb",
    state: "seeding",
    progress: 1,
    size: 8 * 1024 ** 3,
    download_speed: 0,
    upload_speed: 2 * 1024 ** 2,
    eta: null,
    category: "tv",
    tags: ["jackett"],
    save_path: "/downloads/tv",
  },
  {
    info_hash: "ccc333",
    name: "Ubuntu.24.04.LTS.iso",
    state: "paused",
    progress: 0.2,
    size: 5 * 1024 ** 3,
    download_speed: 0,
    upload_speed: 0,
    eta: null,
    category: null,
    tags: [],
    save_path: "/downloads",
  },
];

describe("DownloadsQueueDrawer", () => {
  it("renders filter tabs, filters torrents, and invokes pause/resume/remove with explicit delete-files confirmation", async () => {
    const onAction = vi.fn().mockResolvedValue(true);
    const onRefresh = vi.fn();

    render(
      <DownloadsQueueDrawer
        open={true}
        onClose={vi.fn()}
        clientName="qBittorrent"
        torrents={sampleTorrents}
        loading={false}
        error={null}
        actionPendingHashes={new Set()}
        onRefresh={onRefresh}
        onAction={onAction}
      />
    );

    expect(screen.getByText("Downloads Queue")).toBeInTheDocument();
    expect(screen.getByText(/Dune\.Part\.Two/)).toBeInTheDocument();
    expect(screen.getByText(/Severance\.S02/)).toBeInTheDocument();

    // Filter to Paused tab
    fireEvent.click(screen.getByRole("tab", { name: /Paused/i }));
    expect(screen.getByText(/Ubuntu\.24\.04/)).toBeInTheDocument();
    expect(screen.queryByText(/Dune\.Part\.Two/)).not.toBeInTheDocument();

    // Resume paused torrent
    fireEvent.click(screen.getByRole("button", { name: /Resume Ubuntu/i }));
    expect(onAction).toHaveBeenCalledWith("ccc333", "resume");

    // Switch back to All and pause downloading torrent
    fireEvent.click(screen.getByRole("tab", { name: /All/i }));
    fireEvent.click(screen.getByRole("button", { name: /Pause Dune/i }));
    expect(onAction).toHaveBeenCalledWith("aaa111", "pause");

    // Open remove confirmation and choose Delete torrent & files
    fireEvent.click(screen.getByRole("button", { name: /Remove Dune/i }));
    const deleteFilesBtn = screen.getByRole("button", {
      name: /Delete torrent & files/i,
    });
    fireEvent.click(deleteFilesBtn);
    expect(onAction).toHaveBeenCalledWith("aaa111", "remove", true);
  });
});
