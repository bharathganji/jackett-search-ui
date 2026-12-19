import { render, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  DownloadsSubsystemController,
  type DownloadsSubsystemSnapshot,
} from "./DownloadsSubsystemController";

vi.mock("@/lib/downloadClientApi", () => ({
  fetchDownloadClients: vi.fn().mockResolvedValue({
    clients: [],
    error: null,
  }),
  fetchDownloadTorrents: vi.fn().mockResolvedValue({
    torrents: [],
    telemetry: null,
  }),
  sendToDownloadClient: vi.fn(),
  performDownloadTorrentAction: vi.fn(),
  MAX_DOWNLOAD_SEND_ITEMS: 50,
}));

describe("DownloadsSubsystemController", () => {
  it("mounts download clients and queue hooks and publishes a snapshot", async () => {
    const snapshots: DownloadsSubsystemSnapshot[] = [];
    render(
      <DownloadsSubsystemController
        isDownloadsDrawerOpen={false}
        onSnapshot={(snap) => snapshots.push(snap)}
      />
    );

    await waitFor(() => {
      expect(snapshots.length).toBeGreaterThan(0);
    });
    const latest = snapshots[snapshots.length - 1]!;
    expect(latest.downloadClientsState.clients).toEqual([]);
    expect(latest.downloadQueueState.torrents).toEqual([]);
    expect(latest.downloadRouting).toBeUndefined();
  });
});
