import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { TorrentInspectResponse } from "@/lib/torrentInspectApi";

import { TorrentFilesTab } from "./TorrentFilesTab";

function makeInspectData(
  overrides: Partial<TorrentInspectResponse> = {}
): TorrentInspectResponse {
  return {
    source: "torrent",
    name: "Release.Pack",
    info_hash: "abc123",
    total_size: 2048,
    total_files: 3,
    truncated: false,
    is_private: true,
    piece_length: 262144,
    piece_count: 8,
    comment: "Test release",
    creation_date: null,
    trackers: ["https://tracker.example/announce"],
    files: [
      { path: "Release/README", size: 200 },
      { path: "Release/movie.mkv", size: 1500 },
      { path: "Release/setup.exe", size: 348 },
    ],
    extensions: [
      { extension: ".mkv", count: 1, size: 1500 },
      { extension: ".exe", count: 1, size: 348 },
      { extension: "(none)", count: 1, size: 200 },
    ],
    suspicious_files: ["Release/setup.exe"],
    ...overrides,
  };
}

describe("TorrentFilesTab", () => {
  it("renders magnet-only fallback when hasTorrentLink is false", () => {
    render(
      <TorrentFilesTab
        loading={false}
        error={null}
        data={null}
        hasTorrentLink={false}
        fallbackTitle="Magnet Release"
        fallbackInfoHash="deadbeef"
        onRetry={vi.fn()}
      />
    );

    expect(screen.getByText(/Magnet-only release/i)).toBeInTheDocument();
    expect(screen.getByText("Magnet Release")).toBeInTheDocument();
    expect(screen.getByText(/deadbeef/i)).toBeInTheDocument();
  });

  it("renders loading and error states with retry callback", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    const { rerender } = render(
      <TorrentFilesTab
        loading={true}
        error={null}
        data={null}
        hasTorrentLink={true}
        fallbackTitle="Release"
        fallbackInfoHash={null}
        onRetry={onRetry}
      />
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      /Inspecting \.torrent file tree/i
    );

    rerender(
      <TorrentFilesTab
        loading={false}
        error="Tracker timeout"
        data={null}
        hasTorrentLink={true}
        fallbackTitle="Release"
        fallbackInfoHash={null}
        onRetry={onRetry}
      />
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Tracker timeout");
    await user.click(screen.getByRole("button", { name: /Retry inspection/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("filters extensionless files via '(none)' chip, marks suspicious rows and folders, and provides keyboard-scrollable region", async () => {
    const user = userEvent.setup();
    const data = makeInspectData();

    render(
      <TorrentFilesTab
        loading={false}
        error={null}
        data={data}
        hasTorrentLink={true}
        fallbackTitle="Release"
        fallbackInfoHash="abc123"
        onRetry={vi.fn()}
      />
    );

    const treeRegion = screen.getByRole("region", {
      name: /Torrent file list/i,
    });
    expect(treeRegion).toHaveAttribute("tabindex", "0");

    // Folder warning accessible sr-only text & suspicious file row indicator
    expect(screen.getByText("Contains suspicious files")).toBeInTheDocument();
    expect(screen.getByText("Suspicious")).toBeInTheDocument();

    // Clicking "(none)" extension chip filters to extensionless README only
    const noneChip = screen.getByRole("button", { name: /\(none\) \(1\)/i });
    await user.click(noneChip);
    expect(noneChip).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("README")).toBeInTheDocument();
    expect(screen.queryByText("movie.mkv")).not.toBeInTheDocument();
  });

  it("resets filter text and extension chip when data changes to a different torrent", async () => {
    const user = userEvent.setup();
    const first = makeInspectData();
    const second = makeInspectData({
      name: "Second.Pack",
      info_hash: "def456",
      files: [{ path: "Second/episode.mkv", size: 1024 }],
      extensions: [{ extension: ".mkv", count: 1, size: 1024 }],
      suspicious_files: [],
    });

    const { rerender } = render(
      <TorrentFilesTab
        loading={false}
        error={null}
        data={first}
        hasTorrentLink={true}
        fallbackTitle="First"
        fallbackInfoHash="abc123"
        onRetry={vi.fn()}
      />
    );

    const filterInput = screen.getByRole("textbox", {
      name: /Filter torrent files/i,
    });
    await user.type(filterInput, "README");
    expect(filterInput).toHaveValue("README");

    rerender(
      <TorrentFilesTab
        loading={false}
        error={null}
        data={second}
        hasTorrentLink={true}
        fallbackTitle="Second"
        fallbackInfoHash="def456"
        onRetry={vi.fn()}
      />
    );

    expect(filterInput).toHaveValue("");
    expect(screen.getByText("episode.mkv")).toBeInTheDocument();
  });
});
