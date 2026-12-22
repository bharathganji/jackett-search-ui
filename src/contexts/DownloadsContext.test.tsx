import { memo } from "react";

import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { DownloadQueueSnapshot } from "@/components/lazy/DownloadsSubsystemController";

import {
  DownloadsProvider,
  useDownloadBadges,
  useDownloadClientsState,
  useDownloadFreeSpace,
  useDownloadQueueMembership,
  useDownloadQueueState,
  useDownloadQueueSummary,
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

  it("does not re-render badge or summary consumers on speed-only poll ticks while full queue consumers update", () => {
    const badgeRenderSpy = vi.fn();
    const summaryRenderSpy = vi.fn();
    const queueRenderSpy = vi.fn();
    let publishQueue: ((q: DownloadQueueSnapshot) => void) | null = null;

    const BadgeConsumer = memo(function BadgeConsumer() {
      badgeRenderSpy();
      const badges = useDownloadBadges();
      const actions = useDownloadsActions();
      publishQueue = actions?.publishQueueSlice ?? null;
      return <div data-testid="badges">{badges?.liveInfoHashes.size ?? 0}</div>;
    });

    const SummaryConsumer = memo(function SummaryConsumer() {
      summaryRenderSpy();
      const summary = useDownloadQueueSummary();
      return (
        <div data-testid="summary">
          {summary?.downloadingCount ?? 0}/{summary?.totalCount ?? 0}
        </div>
      );
    });

    const QueueConsumer = memo(function QueueConsumer() {
      queueRenderSpy();
      const queue = useDownloadQueueState();
      return (
        <div data-testid="speed">{queue?.telemetry.downloadSpeed ?? 0}</div>
      );
    });

    render(
      <DownloadsProvider initialMounted={true}>
        <BadgeConsumer />
        <SummaryConsumer />
        <QueueConsumer />
      </DownloadsProvider>
    );

    const sharedHashes = new Set(["abc"]);
    const sharedBadges = new Map();
    const baseSnapshot: DownloadQueueSnapshot = {
      ...makeQueueSnapshot(1),
      torrents: [{ info_hash: "abc" } as DownloadQueueSnapshot["torrents"][0]],
      liveInfoHashes: sharedHashes,
      liveBadgeByHash: sharedBadges,
    };

    act(() => {
      publishQueue?.({
        ...baseSnapshot,
        telemetry: { ...baseSnapshot.telemetry, downloadSpeed: 1000 },
      });
    });

    expect(badgeRenderSpy).toHaveBeenCalledTimes(2);
    expect(summaryRenderSpy).toHaveBeenCalledTimes(2);
    expect(queueRenderSpy).toHaveBeenCalledTimes(2);

    // Speed-only poll tick with identical badge maps and counts
    act(() => {
      publishQueue?.({
        ...baseSnapshot,
        telemetry: { ...baseSnapshot.telemetry, downloadSpeed: 2500 },
      });
    });

    expect(screen.getByTestId("speed")).toHaveTextContent("2500");
    expect(queueRenderSpy).toHaveBeenCalledTimes(3);
    expect(badgeRenderSpy).toHaveBeenCalledTimes(2);
    expect(summaryRenderSpy).toHaveBeenCalledTimes(2);
  });

  it("isolates volatile freeSpaceBytes updates from DownloadClientsContext consumers", () => {
    const clientsRenderSpy = vi.fn();
    const freeSpaceRenderSpy = vi.fn();
    let actionsRef: ReturnType<typeof useDownloadsActions> = null;

    const ClientsConsumer = memo(function ClientsConsumer() {
      clientsRenderSpy();
      const clients = useDownloadClientsState();
      actionsRef = useDownloadsActions();
      return <div data-testid="clients">{clients ? "ready" : "empty"}</div>;
    });

    const FreeSpaceConsumer = memo(function FreeSpaceConsumer() {
      freeSpaceRenderSpy();
      const freeSpace = useDownloadFreeSpace();
      return <div data-testid="free-space">{freeSpace ?? "unknown"}</div>;
    });

    render(
      <DownloadsProvider initialMounted={true}>
        <ClientsConsumer />
        <FreeSpaceConsumer />
      </DownloadsProvider>
    );

    expect(clientsRenderSpy).toHaveBeenCalledTimes(1);
    expect(freeSpaceRenderSpy).toHaveBeenCalledTimes(1);

    act(() => {
      actionsRef?.publishFreeSpace(500_000_000_000);
    });
    expect(screen.getByTestId("free-space")).toHaveTextContent("500000000000");
    expect(freeSpaceRenderSpy).toHaveBeenCalledTimes(2);
    expect(clientsRenderSpy).toHaveBeenCalledTimes(1);

    act(() => {
      actionsRef?.publishFreeSpace(499_500_000_000);
    });
    expect(screen.getByTestId("free-space")).toHaveTextContent("499500000000");
    expect(freeSpaceRenderSpy).toHaveBeenCalledTimes(3);
    expect(clientsRenderSpy).toHaveBeenCalledTimes(1);
  });

  it("keeps DownloadQueueMembershipContext stable on transfer/state ticks and updates on add, remove, or rename", () => {
    const membershipRenderSpy = vi.fn();
    let publishQueue: ((q: DownloadQueueSnapshot) => void) | null = null;

    const MembershipConsumer = memo(function MembershipConsumer() {
      membershipRenderSpy();
      const membership = useDownloadQueueMembership();
      const actions = useDownloadsActions();
      publishQueue = actions?.publishQueueSlice ?? null;
      return (
        <div data-testid="membership">
          {membership.map((t) => `${t.info_hash}:${t.name}`).join(",")}
        </div>
      );
    });

    render(
      <DownloadsProvider initialMounted={true}>
        <MembershipConsumer />
      </DownloadsProvider>
    );

    expect(membershipRenderSpy).toHaveBeenCalledTimes(1);

    const torrent1 = {
      info_hash: "h1",
      name: "Show.S01E01",
      state: "downloading",
      progress: 0.2,
      download_speed: 1000,
      upload_speed: 0,
      eta: 120,
    } as DownloadQueueSnapshot["torrents"][0];

    act(() => {
      publishQueue?.({ ...makeQueueSnapshot(1), torrents: [torrent1] });
    });
    expect(membershipRenderSpy).toHaveBeenCalledTimes(2);

    // Transfer/progress/state update with identical info_hash + name -> NO re-render
    act(() => {
      publishQueue?.({
        ...makeQueueSnapshot(0),
        torrents: [
          {
            ...torrent1,
            state: "seeding",
            progress: 1,
            download_speed: 0,
            eta: null,
          },
        ],
      });
    });
    expect(membershipRenderSpy).toHaveBeenCalledTimes(2);

    // Rename triggers update
    act(() => {
      publishQueue?.({
        ...makeQueueSnapshot(0),
        torrents: [{ ...torrent1, name: "Show.S01E01.REPACK" }],
      });
    });
    expect(membershipRenderSpy).toHaveBeenCalledTimes(3);
    expect(screen.getByTestId("membership")).toHaveTextContent(
      "h1:Show.S01E01.REPACK"
    );

    // Add torrent triggers update
    act(() => {
      publishQueue?.({
        ...makeQueueSnapshot(1),
        torrents: [
          { ...torrent1, name: "Show.S01E01.REPACK" },
          { ...torrent1, info_hash: "h2", name: "Show.S01E02" },
        ],
      });
    });
    expect(membershipRenderSpy).toHaveBeenCalledTimes(4);
    expect(screen.getByTestId("membership")).toHaveTextContent(
      "h1:Show.S01E01.REPACK,h2:Show.S01E02"
    );
  });
});
