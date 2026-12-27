import { memo } from "react";

import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { HeaderDownloadControls } from "@/components/HeaderDownloadControls";
import {
  DownloadsProvider,
  useDownloadClientsState,
  useDownloadFreeSpace,
  useDownloadQueueState,
} from "@/contexts/DownloadsContext";
import * as downloadClientApi from "@/lib/downloadClientApi";

import {
  DownloadsSubsystemController,
  type DownloadsSubsystemSnapshot,
} from "./DownloadsSubsystemController";

describe("DownloadsSubsystemController", () => {
  beforeEach(() => {
    vi.spyOn(downloadClientApi, "fetchDownloadClients").mockResolvedValue({
      status: "ok",
      clients: [],
      default_client_id: null,
    });
    vi.spyOn(downloadClientApi, "fetchDownloadTorrents").mockResolvedValue({
      notModified: false,
      client_id: "",
      torrents: [],
      etag: null,
    });
    vi.spyOn(downloadClientApi, "sendToDownloadClient").mockResolvedValue({
      client_id: "qb-main",
      queued: 1,
      duplicates: 0,
      failed: 0,
      results: [],
    });
    vi.spyOn(
      downloadClientApi,
      "performDownloadTorrentAction"
    ).mockResolvedValue({
      client_id: "qb-main",
      action: "pause",
      hashes: ["hash-1"],
      success: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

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

  it("does not re-render DownloadClientsContext consumers or header controls on transfer/free-space poll ticks", async () => {
    vi.useFakeTimers();

    const activeClient: downloadClientApi.DownloadClientInfo = {
      id: "qb-main",
      type: "qbittorrent",
      name: "qBittorrent",
      configured: true,
      reachable: true,
      categories: ["movies"],
      category_save_paths: {},
      available_tags: [],
      default_save_path: "/downloads",
      free_space_bytes: 100_000_000_000,
      default_category: null,
      default_tags: [],
      default_paused: false,
      supports_categories: true,
      supports_tags: true,
      supports_paused: true,
      supports_save_path: true,
    };

    vi.mocked(downloadClientApi.fetchDownloadClients).mockResolvedValue({
      status: "ok",
      clients: [activeClient],
      default_client_id: "qb-main",
    });

    let pollCount = 0;
    vi.mocked(downloadClientApi.fetchDownloadTorrents).mockImplementation(
      async () => {
        pollCount += 1;
        return {
          notModified: false,
          client_id: "qb-main",
          etag: `"rev-${pollCount}"`,
          free_space_bytes: 100_000_000_000 - pollCount * 10_000_000,
          download_speed: pollCount * 1_000_000,
          upload_speed: 50_000,
          alt_speed_enabled: false,
          torrents: [
            {
              info_hash: "aaa111",
              name: "Ubuntu.24.04.ISO",
              state: "downloading",
              progress: Math.min(0.95, 0.2 * pollCount),
              size: 4_000_000_000,
              download_speed: pollCount * 1_000_000,
              upload_speed: 50_000,
              eta: Math.max(10, 200 - pollCount * 30),
              category: "movies",
              tags: [],
              save_path: "/downloads",
            },
          ],
        };
      }
    );

    const clientsRenderSpy = vi.fn();
    const headerRenderSpy = vi.fn();
    const queueRenderSpy = vi.fn();
    const freeSpaceRenderSpy = vi.fn();

    const ClientsProbe = memo(function ClientsProbe() {
      clientsRenderSpy();
      const clients = useDownloadClientsState();
      return (
        <div data-testid="client-name">
          {clients?.downloadClientsState.activeClient?.name ?? "none"}
        </div>
      );
    });

    const HeaderProbe = memo(function HeaderProbe() {
      headerRenderSpy();
      return <HeaderDownloadControls />;
    });

    const QueueProbe = memo(function QueueProbe() {
      queueRenderSpy();
      const queue = useDownloadQueueState();
      return (
        <div data-testid="queue-speed">
          {queue?.telemetry.downloadSpeed ?? 0}
        </div>
      );
    });

    const FreeSpaceProbe = memo(function FreeSpaceProbe() {
      freeSpaceRenderSpy();
      const freeSpace = useDownloadFreeSpace();
      return <div data-testid="free-space">{freeSpace ?? 0}</div>;
    });

    render(
      <DownloadsProvider initialMounted={true}>
        <DownloadsSubsystemController isDownloadsDrawerOpen={true} />
        <ClientsProbe />
        <HeaderProbe />
        <QueueProbe />
        <FreeSpaceProbe />
      </DownloadsProvider>
    );

    // Let initial discovery + first queue poll settle
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(screen.getByTestId("client-name")).toHaveTextContent("qBittorrent");
    expect(screen.getByTestId("queue-speed")).toHaveTextContent("1000000");

    const clientsRendersAfterHydration = clientsRenderSpy.mock.calls.length;
    const headerRendersAfterHydration = headerRenderSpy.mock.calls.length;
    const queueRendersAfterHydration = queueRenderSpy.mock.calls.length;
    const freeSpaceRendersAfterHydration = freeSpaceRenderSpy.mock.calls.length;

    // Advance 2 active poll ticks (each mutating speed, progress, ETA, and free_space_bytes)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4000);
    });

    expect(screen.getByTestId("queue-speed")).toHaveTextContent("3000000");
    expect(queueRenderSpy.mock.calls.length).toBeGreaterThan(
      queueRendersAfterHydration
    );
    expect(freeSpaceRenderSpy.mock.calls.length).toBeGreaterThan(
      freeSpaceRendersAfterHydration
    );
    // DownloadClientsContext consumers and HeaderDownloadControls MUST NOT re-render
    expect(clientsRenderSpy.mock.calls.length).toBe(
      clientsRendersAfterHydration
    );
    expect(headerRenderSpy.mock.calls.length).toBe(headerRendersAfterHydration);
  });
});
