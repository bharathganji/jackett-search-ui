import { memo } from "react";

import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { DownloadQueueSnapshot } from "@/components/lazy/DownloadsSubsystemController";

import {
  DownloadsProvider,
  useDownloadClientsState,
  useDownloadQueueState,
  useDownloadsActions,
  useDownloadsUi,
} from "./DownloadsContext";

function makeQueueSnapshot(downloadingCount: number): DownloadQueueSnapshot {
  return {
    torrents: [],
    telemetry: {
      downloadSpeed: 0,
      uploadSpeed: 0,
      freeSpaceBytes: null,
      altSpeedEnabled: null,
    },
    altSpeedPending: false,
    loading: false,
    error: null,
    unreachable: false,
    downloadingCount,
    totalCount: 0,
    liveInfoHashes: new Set<string>(),
    liveStatusByHash: new Map(),
    liveBadgeByHash: new Map(),
    actionPendingHashes: new Set<string>(),
    refresh: vi.fn(async () => {}),
    performAction: vi.fn(async () => true),
    performBulkAction: vi.fn(async () => true),
    updateMetadata: vi.fn(async () => true),
    toggleAltSpeed: vi.fn(async () => true),
  };
}

describe("DownloadsContext", () => {
  it("isolates queue poll updates from consumers of clients state and actions", () => {
    const clientsRenderSpy = vi.fn();
    const queueRenderSpy = vi.fn();
    let publishQueue: ((q: DownloadQueueSnapshot) => void) | null = null;

    const ClientsConsumer = memo(function ClientsConsumer() {
      clientsRenderSpy();
      const clients = useDownloadClientsState();
      const actions = useDownloadsActions();
      publishQueue = actions?.publishQueueSlice ?? null;
      return <div data-testid="clients">{clients ? "ready" : "empty"}</div>;
    });

    const QueueConsumer = memo(function QueueConsumer() {
      queueRenderSpy();
      const queue = useDownloadQueueState();
      return <div data-testid="queue">{queue?.downloadingCount ?? "none"}</div>;
    });

    render(
      <DownloadsProvider initialMounted={true}>
        <ClientsConsumer />
        <QueueConsumer />
      </DownloadsProvider>
    );

    expect(clientsRenderSpy).toHaveBeenCalledTimes(1);
    expect(queueRenderSpy).toHaveBeenCalledTimes(1);

    act(() => {
      publishQueue?.(makeQueueSnapshot(3));
    });

    expect(screen.getByTestId("queue")).toHaveTextContent("3");
    expect(queueRenderSpy).toHaveBeenCalledTimes(2);
    // Clients consumer MUST NOT re-render when queue polls update!
    expect(clientsRenderSpy).toHaveBeenCalledTimes(1);
  });

  it("opens and closes the downloads drawer and mounts the subsystem", () => {
    let actionsRef: ReturnType<typeof useDownloadsActions> = null;
    function UiConsumer() {
      const ui = useDownloadsUi();
      actionsRef = useDownloadsActions();
      return (
        <div>
          <span data-testid="open">{String(ui?.isDownloadsDrawerOpen)}</span>
          <span data-testid="mounted">{String(ui?.downloadsMounted)}</span>
        </div>
      );
    }

    render(
      <DownloadsProvider initialMounted={false}>
        <UiConsumer />
      </DownloadsProvider>
    );

    expect(screen.getByTestId("open")).toHaveTextContent("false");
    expect(screen.getByTestId("mounted")).toHaveTextContent("false");

    act(() => {
      actionsRef?.openDownloadsDrawer();
    });
    expect(screen.getByTestId("open")).toHaveTextContent("true");
    expect(screen.getByTestId("mounted")).toHaveTextContent("true");

    act(() => {
      actionsRef?.closeDownloadsDrawer();
    });
    expect(screen.getByTestId("open")).toHaveTextContent("false");
  });
});
