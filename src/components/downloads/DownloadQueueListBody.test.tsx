import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { DownloadTorrentItem } from "@/lib/api";

import { DownloadQueueListBody } from "./DownloadQueueListBody";

const sampleTorrent: DownloadTorrentItem = {
  info_hash: "abc123",
  name: "Ubuntu ISO",
  state: "downloading",
  progress: 0.5,
  size: 1024,
  download_speed: 100,
  upload_speed: 0,
  eta: 60,
  category: "linux",
  tags: ["iso"],
  save_path: "/downloads",
};

describe("DownloadQueueListBody", () => {
  it("renders selection bar, Clear filters, and Reset filters in empty filtered state", () => {
    const onToggleSelectAllVisible = vi.fn();
    const onResetFilters = vi.fn();

    render(
      <DownloadQueueListBody
        torrents={[sampleTorrent]}
        visibleTorrents={[]}
        loading={false}
        error={null}
        hasActiveFilters={true}
        allVisibleSelected={false}
        someVisibleSelected={false}
        onToggleSelectAllVisible={onToggleSelectAllVisible}
        onResetFilters={onResetFilters}
        computeItemKey={(_i, t) => t.info_hash}
        renderQueueItem={(_i, t) => <div>{t.name}</div>}
      />
    );

    expect(screen.getByText(/Select all visible \(0\)/i)).toBeInTheDocument();
    expect(
      screen.getByText(/No torrents match the current filters/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Reset filters/i }));
    expect(onResetFilters).toHaveBeenCalledTimes(1);
  });
});
