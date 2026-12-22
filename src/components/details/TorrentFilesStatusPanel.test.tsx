import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TorrentFilesStatusPanel } from "./TorrentFilesStatusPanel";

describe("TorrentFilesStatusPanel", () => {
  it("renders magnet-only fallback when hasTorrentLink is false", () => {
    render(
      <TorrentFilesStatusPanel
        hasTorrentLink={false}
        loading={false}
        error={null}
        data={null}
        fallbackTitle="Ubuntu ISO"
        fallbackInfoHash="abc123"
        onRetry={vi.fn()}
      />
    );
    expect(screen.getByText("Magnet-only release")).toBeInTheDocument();
    expect(screen.getByText("InfoHash: abc123")).toBeInTheDocument();
  });

  it("renders loading and error retry states", () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <TorrentFilesStatusPanel
        hasTorrentLink={true}
        loading={true}
        error={null}
        data={null}
        fallbackTitle="Ubuntu"
        fallbackInfoHash={null}
        onRetry={onRetry}
      />
    );
    expect(
      screen.getByText("Inspecting .torrent file tree...")
    ).toBeInTheDocument();

    rerender(
      <TorrentFilesStatusPanel
        hasTorrentLink={true}
        loading={false}
        error="Timeout"
        data={null}
        fallbackTitle="Ubuntu"
        fallbackInfoHash={null}
        onRetry={onRetry}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: /Retry inspection/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("renders magnet redirect fallback when data.source is magnet", () => {
    render(
      <TorrentFilesStatusPanel
        hasTorrentLink={true}
        loading={false}
        error={null}
        data={{
          source: "magnet",
          name: "Redirected Release",
          info_hash: "deadbeef",
          total_size: 0,
          total_files: 0,
          files: [],
          extensions: [],
          suspicious_files: [],
          truncated: false,
          is_private: false,
          comment: null,
          creation_date: null,
          piece_length: null,
          piece_count: null,
          trackers: [],
        }}
        fallbackTitle="Fallback"
        fallbackInfoHash={null}
        onRetry={vi.fn()}
      />
    );
    expect(
      screen.getByText("Tracker redirected to a magnet URI")
    ).toBeInTheDocument();
    expect(screen.getByText("Redirected Release")).toBeInTheDocument();
  });
});
