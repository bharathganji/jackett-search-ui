import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { DownloadTorrentItem } from "@/lib/api";

import { QueueCardTelemetry } from "./QueueCardTelemetry";

const baseItem: DownloadTorrentItem = {
  info_hash: "abc123",
  name: "Ubuntu 24.04 ISO",
  state: "downloading",
  progress: 0.5,
  size: 2 * 1024 ** 3,
  download_speed: 1024 * 1024,
  upload_speed: 512 * 1024,
  eta: 120,
  ratio: 1.25,
  num_seeds: 12,
  num_leechs: 3,
  category: "linux",
  tags: ["iso"],
  save_path: "/downloads/linux",
};

describe("QueueCardTelemetry", () => {
  it("renders title, state badge, speeds, ratio, peers, category, and save path", () => {
    render(<QueueCardTelemetry item={baseItem} />);
    expect(screen.getByText("Ubuntu 24.04 ISO")).toBeInTheDocument();
    expect(screen.getByText("downloading")).toBeInTheDocument();
    expect(screen.getByText(/Ratio 1\.25/)).toBeInTheDocument();
    expect(screen.getByText(/S:12 L:3/)).toBeInTheDocument();
    expect(screen.getByText("linux")).toBeInTheDocument();
    expect(screen.getByText("/downloads/linux")).toBeInTheDocument();
  });
});
