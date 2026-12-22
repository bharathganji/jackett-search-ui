import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import * as api from "@/lib/api";

import { QueueTorrentDiagnosticsPanel } from "./QueueTorrentDiagnosticsPanel";

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof api>();
  return {
    ...actual,
    fetchDownloadTorrentDiagnostics: vi.fn(),
  };
});

describe("QueueTorrentDiagnosticsPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads and renders swarm totals, trackers, and reannounce refresh", async () => {
    const fetchMock = vi.mocked(api.fetchDownloadTorrentDiagnostics);
    fetchMock.mockResolvedValue({
      client_id: "qb-1",
      info_hash: "abc123",
      num_seeds: 12,
      num_leeches: 3,
      peers_connected: 15,
      peers_sending_to_us: 10,
      peers_getting_from_us: 5,
      seeding_time: 7200,
      trackers: [
        {
          url: "https://tracker.example.org/announce",
          status: "working",
          tier: 0,
          num_peers: 15,
          num_seeds: 12,
          num_leeches: 3,
          num_downloaded: 100,
          message: "OK",
          next_announce: null,
        },
      ],
    });

    const onReannounce = vi.fn().mockResolvedValue(true);

    const { container } = render(
      <QueueTorrentDiagnosticsPanel
        id="diag-1"
        infoHash="abc123"
        clientId="qb-1"
        onReannounce={onReannounce}
      />
    );

    await waitFor(() => {
      expect(
        screen.getByText("https://tracker.example.org/announce")
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("region", { name: "Trackers and swarm diagnostics" })
    ).toBeInTheDocument();
    const trackerList = screen.getByRole("list", { name: "Tracker list" });
    expect(trackerList).toHaveAttribute("tabindex", "0");
    expect(screen.getByText("Working")).toBeInTheDocument();
    expect(screen.getByText(/Seeds: 12/i)).toBeInTheDocument();
    expect(screen.getByText(/Seed 2h/i)).toBeInTheDocument();

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: /Reannounce/i }));
    await waitFor(() => {
      expect(onReannounce).toHaveBeenCalledWith("abc123");
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
  });

  it("renders error alert when diagnostics request fails", async () => {
    vi.mocked(api.fetchDownloadTorrentDiagnostics).mockRejectedValue(
      new Error("Client offline")
    );

    render(
      <QueueTorrentDiagnosticsPanel
        id="diag-err"
        infoHash="abc123"
        clientId="qb-1"
      />
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Client offline");
    });
  });
});
