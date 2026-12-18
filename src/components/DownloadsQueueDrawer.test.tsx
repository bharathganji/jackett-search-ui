import type { ReactNode } from "react";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { DownloadTorrentItem } from "@/lib/api";

import { DownloadsQueueDrawer } from "./DownloadsQueueDrawer";

vi.mock("react-virtuoso", () => ({
  Virtuoso: ({
    data,
    computeItemKey,
    itemContent,
  }: {
    data: DownloadTorrentItem[];
    computeItemKey?: (index: number, item: DownloadTorrentItem) => string;
    itemContent: (index: number, item: DownloadTorrentItem) => ReactNode;
  }) => (
    <div data-testid="virtuoso-queue-list">
      {data.map((item, idx) => (
        <div key={computeItemKey ? computeItemKey(idx, item) : idx}>
          {itemContent(idx, item)}
        </div>
      ))}
    </div>
  ),
}));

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
    expect(screen.getByTestId("virtuoso-queue-list")).toBeInTheDocument();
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

  it("implements WAI-ARIA Tabs with roving tabIndex, Arrow/Home/End navigation, and linked tabpanel", () => {
    render(
      <DownloadsQueueDrawer
        open={true}
        onClose={vi.fn()}
        clientName="qBittorrent"
        torrents={sampleTorrents}
        loading={false}
        error={null}
        actionPendingHashes={new Set()}
        onRefresh={vi.fn()}
        onAction={vi.fn().mockResolvedValue(true)}
      />
    );

    const allTab = screen.getByRole("tab", { name: /All/i });
    const downloadingTab = screen.getByRole("tab", { name: /Downloading/i });
    const seedingTab = screen.getByRole("tab", { name: /Seeding/i });
    const pausedTab = screen.getByRole("tab", { name: /Paused/i });
    const panel = screen.getByRole("tabpanel");

    expect(allTab).toHaveAttribute("tabindex", "0");
    expect(downloadingTab).toHaveAttribute("tabindex", "-1");
    expect(allTab).toHaveAttribute("aria-controls", panel.id);
    expect(panel).toHaveAttribute("aria-labelledby", allTab.id);

    allTab.focus();
    fireEvent.keyDown(allTab, { key: "ArrowRight" });
    expect(downloadingTab).toHaveAttribute("aria-selected", "true");
    expect(downloadingTab).toHaveAttribute("tabindex", "0");
    expect(document.activeElement).toBe(downloadingTab);
    expect(panel).toHaveAttribute("aria-labelledby", downloadingTab.id);

    fireEvent.keyDown(downloadingTab, { key: "End" });
    expect(pausedTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(pausedTab);

    fireEvent.keyDown(pausedTab, { key: "ArrowRight" });
    expect(allTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(allTab);

    fireEvent.keyDown(allTab, { key: "ArrowLeft" });
    expect(pausedTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(pausedTab);

    fireEvent.keyDown(pausedTab, { key: "Home" });
    expect(allTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(allTab);
    expect(seedingTab).toHaveAttribute("tabindex", "-1");
  });

  it("exposes polite loading status when fetching initial torrents", () => {
    render(
      <DownloadsQueueDrawer
        open={true}
        onClose={vi.fn()}
        clientName="qBittorrent"
        torrents={[]}
        loading={true}
        error={null}
        actionPendingHashes={new Set()}
        onRefresh={vi.fn()}
        onAction={vi.fn().mockResolvedValue(true)}
      />
    );

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent(/Loading active torrents/i);
  });

  it("restores focus to Remove button on Cancel and to close button when last torrent is removed", async () => {
    const onAction = vi.fn().mockResolvedValue(true);
    const { rerender } = render(
      <DownloadsQueueDrawer
        open={true}
        onClose={vi.fn()}
        clientName="qBittorrent"
        torrents={[sampleTorrents[0]!]}
        loading={false}
        error={null}
        actionPendingHashes={new Set()}
        onRefresh={vi.fn()}
        onAction={onAction}
      />
    );

    const removeBtn = screen.getByRole("button", { name: /Remove Dune/i });
    fireEvent.click(removeBtn);
    const cancelBtn = screen.getByRole("button", { name: /^Cancel$/i });
    cancelBtn.focus();
    fireEvent.click(cancelBtn);

    await waitFor(() => {
      expect(document.activeElement).toBe(removeBtn);
    });

    fireEvent.click(removeBtn);
    fireEvent.click(
      screen.getByRole("button", { name: /Remove torrent only/i })
    );

    rerender(
      <DownloadsQueueDrawer
        open={true}
        onClose={vi.fn()}
        clientName="qBittorrent"
        torrents={[]}
        loading={false}
        error={null}
        actionPendingHashes={new Set()}
        onRefresh={vi.fn()}
        onAction={onAction}
      />
    );

    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: /Close downloads queue/i })
      );
    });
  });
});
