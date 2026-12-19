import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { TorrentInspectResponse } from "@/lib/torrentInspectApi";

import { TorrentFilesSummaryHeader } from "./TorrentFilesSummaryHeader";

const mockData: TorrentInspectResponse = {
  source: "torrent",
  name: "Release",
  total_size: 4 * 1024 ** 3,
  total_files: 2,
  truncated: false,
  files: [],
  extensions: [],
  suspicious_files: ["Release/setup.exe"],
  is_private: true,
  comment: "Uploaded by tester",
  creation_date: null,
  piece_length: 4 * 1024 ** 2,
  piece_count: 1024,
  trackers: ["https://tracker.example/announce"],
  info_hash: "abc",
};

describe("TorrentFilesSummaryHeader", () => {
  it("renders privacy badge, metadata, comment, and suspicious file alert", () => {
    render(<TorrentFilesSummaryHeader data={mockData} />);
    expect(screen.getByText("Private")).toBeInTheDocument();
    expect(screen.getByText(/2 files/i)).toBeInTheDocument();
    expect(screen.getByText("Uploaded by tester")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Release/setup.exe");
  });
});
