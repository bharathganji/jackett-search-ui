import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as torrentInspectApi from "@/lib/torrentInspectApi";
import type { JackettSearchResult } from "@/types/search";

import { CompareFilesCell } from "./CompareFilesCell";

const sampleItem: JackettSearchResult = {
  Title: "Dune.2021.1080p.BluRay",
  IndexerId: "tracker-a",
  Link: "https://example.com/dune.torrent",
  Details: "https://example.com/details",
  Size: 10 * 1024 ** 3,
  Seeders: 20,
  Leechers: 2,
  Files: 3,
  InfoHash: "abc123",
  Year: 2021,
};

describe("CompareFilesCell", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("inspects torrent files on demand and renders extensions, suspicious warning, and top files", async () => {
    vi.spyOn(torrentInspectApi, "inspectTorrent").mockResolvedValue({
      source: "torrent",
      name: "Dune",
      total_size: 10 * 1024 ** 3,
      total_files: 3,
      truncated: false,
      files: [
        { index: 0, path: "Dune/Dune.mkv", size: 9.8 * 1024 ** 3 },
        { index: 1, path: "Dune/Subs/en.srt", size: 50_000 },
        { index: 2, path: "Dune/setup.exe", size: 20_000 },
      ],
      extensions: [
        { extension: ".mkv", count: 1, size: 9.8 * 1024 ** 3 },
        { extension: ".srt", count: 1, size: 50_000 },
      ],
      suspicious_files: ["Dune/setup.exe"],
      is_private: false,
      comment: null,
      creation_date: null,
      piece_length: null,
      piece_count: null,
      trackers: [],
      info_hash: "abc",
    });

    render(<CompareFilesCell item={sampleItem} />);

    fireEvent.click(screen.getByRole("button", { name: /Inspect files/i }));

    await waitFor(() => {
      expect(screen.getByText(/3 files/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/1 suspicious file/i)).toBeInTheDocument();
    expect(screen.getByText(".mkv (1)")).toBeInTheDocument();
    expect(screen.getByText("Dune.mkv")).toBeInTheDocument();
  });

  it("shows Magnet only when no HTTP download link is available", () => {
    render(
      <CompareFilesCell
        item={{
          ...sampleItem,
          Link: "",
          MagnetUri: "magnet:?xt=urn:btih:1234",
        }}
      />
    );
    expect(screen.getByText(/Magnet only/i)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Inspect files/i })
    ).not.toBeInTheDocument();
  });
});
