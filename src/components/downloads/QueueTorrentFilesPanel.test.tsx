import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import * as api from "@/lib/api";

import { QueueTorrentFilesPanel } from "./QueueTorrentFilesPanel";

describe("QueueTorrentFilesPanel", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("loads files and updates priority via API", async () => {
    vi.spyOn(api, "fetchDownloadTorrentFiles").mockResolvedValueOnce({
      client_id: "qbit",
      info_hash: "abc123",
      files: [
        {
          index: 0,
          path: "Movie/video.mkv",
          size: 2048,
          progress: 0.5,
          priority: 1,
        },
        {
          index: 1,
          path: "Movie/sample.mkv",
          size: 512,
          progress: 0,
          priority: 1,
        },
      ],
    });
    const updateSpy = vi
      .spyOn(api, "updateDownloadTorrentFilesPriority")
      .mockResolvedValueOnce({
        client_id: "qbit",
        info_hash: "abc123",
        file_indices: [1],
        priority: 0,
        success: true,
      });
    const onAfterUpdate = vi.fn();

    render(
      <QueueTorrentFilesPanel
        id="files-panel"
        infoHash="abc123"
        clientId="qbit"
        onAfterUpdate={onAfterUpdate}
      />
    );

    expect(await screen.findByText("video.mkv")).toBeInTheDocument();
    const select = screen.getByLabelText("Priority for sample.mkv");
    fireEvent.change(select, { target: { value: "0" } });

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledWith({
        client_id: "qbit",
        hash: "abc123",
        file_indices: [1],
        priority: 0,
      });
    });
    expect(onAfterUpdate).toHaveBeenCalledTimes(1);
  });

  it("shows error state and allows retry", async () => {
    const fetchSpy = vi
      .spyOn(api, "fetchDownloadTorrentFiles")
      .mockRejectedValueOnce(new Error("Client offline"))
      .mockResolvedValueOnce({
        client_id: "qbit",
        info_hash: "abc123",
        files: [],
      });

    render(<QueueTorrentFilesPanel id="files-panel" infoHash="abc123" />);

    expect(await screen.findByText("Client offline")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(
      await screen.findByText(/No files reported yet/i)
    ).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("renders virtualized list container when file count exceeds 30", async () => {
    const manyFiles = Array.from({ length: 45 }, (_, idx) => ({
      index: idx,
      path: `Season1/Episode.${String(idx + 1).padStart(2, "0")}.mkv`,
      size: 1024 * (idx + 1),
      progress: 0.25,
      priority: 1 as const,
    }));
    vi.spyOn(api, "fetchDownloadTorrentFiles").mockResolvedValueOnce({
      client_id: "qbit",
      info_hash: "big123",
      files: manyFiles,
    });

    render(<QueueTorrentFilesPanel id="files-panel" infoHash="big123" />);

    expect(await screen.findByText("Files (45)")).toBeInTheDocument();
    expect(screen.getByTestId("virtuoso-scroller")).toBeInTheDocument();
    expect(screen.getByRole("list")).toBeInTheDocument();
  });
});
