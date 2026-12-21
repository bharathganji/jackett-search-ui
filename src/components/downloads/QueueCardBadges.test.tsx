import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { DownloadTorrentItem } from "@/lib/api";
import { BYTES_PER_MIB } from "@/lib/torrentLimits";

import { QueueCardBadges } from "./QueueCardBadges";

const BASE_ITEM: DownloadTorrentItem = {
  info_hash: "abc",
  name: "Test.Torrent",
  state: "seeding",
  raw_state: "uploading",
  progress: 1,
  size: 1024,
  download_speed: 0,
  upload_speed: 0,
  eta: null,
  category: null,
  tags: [],
  save_path: null,
  ratio: 1.2,
  seeding_time: 4 * 86400 + 6 * 3600,
  num_seeds: 5,
  num_leechs: 1,
  added_on: null,
  error_message: null,
  sequential_download: true,
  first_last_piece_prio: true,
  ratio_limit: 2,
  seeding_time_limit: 4320,
  download_limit: 10 * BYTES_PER_MIB,
  upload_limit: 2 * BYTES_PER_MIB,
};

describe("QueueCardBadges", () => {
  it("renders seeding duration, piece flags, and active limit badges", () => {
    render(<QueueCardBadges item={BASE_ITEM} />);
    expect(screen.getByText("Seed 4d 6h")).toBeInTheDocument();
    expect(screen.getByText("Sequential")).toBeInTheDocument();
    expect(screen.getByText("First/Last")).toBeInTheDocument();
    expect(screen.getByText(/DL cap/i)).toBeInTheDocument();
    expect(screen.getByText(/UL cap/i)).toBeInTheDocument();
    expect(screen.getByText("Ratio 2x")).toBeInTheDocument();
    expect(screen.getByText("Seed time 3d")).toBeInTheDocument();
  });
});
