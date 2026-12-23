import type { ReactNode } from "react";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { LiveAnnouncerProvider } from "@/components/LiveAnnouncer";
import type { DownloadClientInfo, DownloadTorrentItem } from "@/lib/api";

import { DownloadsQueueDrawer } from "./DownloadsQueueDrawer";

vi.mock("react-virtuoso", () => ({
  Virtuoso: ({
    data,
    computeItemKey,
    itemContent,
  }: {
    data: DownloadTorrentItem[];
    computeItemKey?: (index: number, item: DownloadTorrentItem) => string;
    itemContent: (index: number, item: DownloadTorrentItem) => ReactNode;
  }) => (
    <div data-testid="virtuoso-queue-list">
      {data.map((item, idx) => (
        <div key={computeItemKey ? computeItemKey(idx, item) : idx}>
          {itemContent(idx, item)}
        </div>
      ))}
    </div>
  ),
}));

const sampleTorrents: DownloadTorrentItem[] = [
  {
    info_hash: "aaa111",
    name: "Dune.Part.Two.2024.2160p.WEB-DL.HEVC-NTb",
    state: "downloading",
    progress: 0.45,
    size: 12 * 1024 ** 3,
    download_speed: 5 * 1024 ** 2,
    upload_speed: 100 * 1024,
    eta: 900,
    category: "movies",
    tags: ["jackett", "4k"],
    save_path: "/downloads/movies",
  },
  {
    info_hash: "bbb222",
    name: "Severance.S02.1080p.WEB-DL.HEVC-NTb",
    state: "seeding",
    progress: 1,
    size: 8 * 1024 ** 3,
    download_speed: 0,
    upload_speed: 2 * 1024 ** 2,
    eta: null,
    category: "tv",
    tags: ["jackett"],
    save_path: "/downloads/tv",
  },
  {
    info_hash: "ccc333",
    name: "Ubuntu.24.04.LTS.iso",
    state: "paused",
    progress: 0.2,
    size: 5 * 1024 ** 3,
    download_speed: 0,
    upload_speed: 0,
    eta: null,
    category: null,
    tags: [],
    save_path: "/downloads",
  },
];

describe("DownloadsQueueDrawer", () => {
  it("renders filter tabs, filters torrents, and invokes pause/resume/remove with explicit delete-files confirmation", async () => {
    const onAction = vi.fn().mockResolvedValue(true);
    const onRefresh = vi.fn();

    render(
      <DownloadsQueueDrawer
        open={true}
        onClose={vi.fn()}
        clientName="qBittorrent"
        torrents={sampleTorrents}
        loading={false}
        error={null}
        actionPendingHashes={new Set()}
        onRefresh={onRefresh}
        onAction={onAction}
      />
    );

    expect(screen.getByText("Downloads Queue")).toBeInTheDocument();
    expect(screen.getByTestId("virtuoso-queue-list")).toBeInTheDocument();
    expect(screen.getByText(/Dune\.Part\.Two/)).toBeInTheDocument();
    expect(screen.getByText(/Severance\.S02/)).toBeInTheDocument();

    // Filter to Paused tab
    fireEvent.click(screen.getByRole("tab", { name: /Paused/i }));
    expect(screen.getByText(/Ubuntu\.24\.04/)).toBeInTheDocument();
    expect(screen.queryByText(/Dune\.Part\.Two/)).not.toBeInTheDocument();

    // Resume paused torrent
    fireEvent.click(screen.getByRole("button", { name: /Resume Ubuntu/i }));
    expect(onAction).toHaveBeenCalledWith("ccc333", "resume");

    // Switch back to All and pause downloading torrent
    fireEvent.click(screen.getByRole("tab", { name: /All/i }));
    fireEvent.click(screen.getByRole("button", { name: /Pause Dune/i }));
    expect(onAction).toHaveBeenCalledWith("aaa111", "pause");

    // Open remove confirmation and choose Delete torrent & files
    fireEvent.click(screen.getByRole("button", { name: /Remove Dune/i }));
    const deleteFilesBtn = screen.getByRole("button", {
      name: /Delete torrent & files/i,
    });
    fireEvent.click(deleteFilesBtn);
    expect(onAction).toHaveBeenCalledWith("aaa111", "remove", true);
  });

  it("implements WAI-ARIA Tabs with roving tabIndex, Arrow/Home/End navigation, and linked tabpanel", () => {
    render(
      <DownloadsQueueDrawer
        open={true}
        onClose={vi.fn()}
        clientName="qBittorrent"
        torrents={sampleTorrents}
        loading={false}
        error={null}
        actionPendingHashes={new Set()}
        onRefresh={vi.fn()}
        onAction={vi.fn().mockResolvedValue(true)}
      />
    );

    const allTab = screen.getByRole("tab", { name: /All/i });
    const downloadingTab = screen.getByRole("tab", { name: /Downloading/i });
    const seedingTab = screen.getByRole("tab", { name: /Seeding/i });
    const pausedTab = screen.getByRole("tab", { name: /Paused/i });
    const errorTab = screen.getByRole("tab", { name: /Error/i });
    const panel = screen.getByRole("tabpanel");

    expect(allTab).toHaveAttribute("tabindex", "0");
    expect(downloadingTab).toHaveAttribute("tabindex", "-1");
    expect(allTab).toHaveAttribute("aria-controls", panel.id);
    expect(panel).toHaveAttribute("aria-labelledby", allTab.id);

    allTab.focus();
    fireEvent.keyDown(allTab, { key: "ArrowRight" });
    expect(downloadingTab).toHaveAttribute("aria-selected", "true");
    expect(downloadingTab).toHaveAttribute("tabindex", "0");
    expect(document.activeElement).toBe(downloadingTab);
    expect(panel).toHaveAttribute("aria-labelledby", downloadingTab.id);

    fireEvent.keyDown(downloadingTab, { key: "End" });
    expect(errorTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(errorTab);

    fireEvent.keyDown(errorTab, { key: "ArrowRight" });
    expect(allTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(allTab);

    fireEvent.keyDown(allTab, { key: "ArrowLeft" });
    expect(errorTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(errorTab);

    fireEvent.keyDown(errorTab, { key: "Home" });
    expect(allTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(allTab);
    expect(seedingTab).toHaveAttribute("tabindex", "-1");
    expect(pausedTab).toHaveAttribute("tabindex", "-1");
  });

  it("exposes polite loading status when fetching initial torrents", () => {
    render(
      <DownloadsQueueDrawer
        open={true}
        onClose={vi.fn()}
        clientName="qBittorrent"
        torrents={[]}
        loading={true}
        error={null}
        actionPendingHashes={new Set()}
        onRefresh={vi.fn()}
        onAction={vi.fn().mockResolvedValue(true)}
      />
    );

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent(/Loading active torrents/i);
  });

  it("restores focus to Remove button on Cancel and to close button when last torrent is removed", async () => {
    const onAction = vi.fn().mockResolvedValue(true);
    const { rerender } = render(
      <DownloadsQueueDrawer
        open={true}
        onClose={vi.fn()}
        clientName="qBittorrent"
        torrents={[sampleTorrents[0]!]}
        loading={false}
        error={null}
        actionPendingHashes={new Set()}
        onRefresh={vi.fn()}
        onAction={onAction}
      />
    );

    const removeBtn = screen.getByRole("button", { name: /Remove Dune/i });
    fireEvent.click(removeBtn);
    const cancelBtn = screen.getByRole("button", { name: /^Cancel$/i });
    cancelBtn.focus();
    fireEvent.click(cancelBtn);

    await waitFor(() => {
      expect(document.activeElement).toBe(removeBtn);
    });

    fireEvent.click(removeBtn);
    fireEvent.click(
      screen.getByRole("button", { name: /Remove torrent only/i })
    );

    rerender(
      <DownloadsQueueDrawer
        open={true}
        onClose={vi.fn()}
        clientName="qBittorrent"
        torrents={[]}
        loading={false}
        error={null}
        actionPendingHashes={new Set()}
        onRefresh={vi.fn()}
        onAction={onAction}
      />
    );

    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: /Close downloads queue/i })
      );
    });
  });

  it("renders telemetry strip, toggles alt-speed, filters errors, and executes bulk actions with remove confirmation", async () => {
    const onToggleAltSpeed = vi.fn();
    const onBulkAction = vi.fn().mockResolvedValue(true);
    const onAction = vi.fn().mockResolvedValue(true);

    render(
      <DownloadsQueueDrawer
        open={true}
        onClose={vi.fn()}
        clientName="qBittorrent"
        torrents={[
          {
            ...sampleTorrents[0]!,
            ratio: 1.25,
            num_seeds: 14,
            num_leechs: 2,
          },
          {
            ...sampleTorrents[1]!,
            state: "error",
            error_message: "Tracker returned 403",
          },
        ]}
        telemetry={{
          freeSpaceBytes: 500_000_000_000,
          downloadSpeed: 10 * 1024 ** 2,
          uploadSpeed: 2 * 1024 ** 2,
          altSpeedEnabled: false,
        }}
        altSpeedPending={false}
        loading={false}
        error={null}
        actionPendingHashes={new Set()}
        onRefresh={vi.fn()}
        onAction={onAction}
        onBulkAction={onBulkAction}
        onToggleAltSpeed={onToggleAltSpeed}
      />
    );

    expect(screen.getByText(/10\.0 MB\/s/i)).toBeInTheDocument();
    expect(screen.getByText(/free/i)).toBeInTheDocument();
    expect(screen.getByText(/Ratio 1\.25/i)).toBeInTheDocument();
    expect(screen.getByText(/S:14 L:2/i)).toBeInTheDocument();
    expect(screen.getByText(/Tracker returned 403/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Alt Speed: Off/i }));
    expect(onToggleAltSpeed).toHaveBeenCalledTimes(1);

    // Single-item recheck
    fireEvent.click(screen.getByRole("button", { name: /Recheck Dune/i }));
    expect(onAction).toHaveBeenCalledWith(
      sampleTorrents[0]!.info_hash,
      "recheck"
    );

    // Multi-select + bulk remove confirmation
    const checkboxes = screen.getAllByRole("checkbox");
    // checkboxes[0] is "Select all visible torrents"
    fireEvent.click(checkboxes[1]!);
    fireEvent.click(checkboxes[2]!);
    expect(await screen.findByText("2 selected")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Pause$/i }));
    await waitFor(() => {
      expect(onBulkAction).toHaveBeenCalledWith(
        [sampleTorrents[0]!.info_hash, sampleTorrents[1]!.info_hash],
        "pause",
        undefined
      );
    });

    fireEvent.click(screen.getByRole("button", { name: /^Remove$/i }));
    fireEvent.click(
      screen.getByRole("button", { name: /Delete torrents & files/i })
    );
    await waitFor(() => {
      expect(onBulkAction).toHaveBeenCalledWith(
        [sampleTorrents[0]!.info_hash, sampleTorrents[1]!.info_hash],
        "remove",
        true
      );
    });
  });

  it("renders inline header client switcher for 2+ clients, filters by category/tag, supports tri-state select-all visible, and scopes bulk actions", async () => {
    const qbClient: DownloadClientInfo = {
      id: "qb-main",
      type: "qbittorrent",
      name: "qBittorrent",
      configured: true,
      reachable: true,
      categories: ["movies", "tv"],
      category_save_paths: {},
      available_tags: ["jackett", "4k"],
      default_save_path: "/downloads",
      default_category: null,
      default_tags: [],
      default_paused: false,
      supports_categories: true,
      supports_tags: true,
      supports_paused: true,
      supports_save_path: true,
    };
    const trClient: DownloadClientInfo = {
      ...qbClient,
      id: "tr-box",
      type: "transmission",
      name: "Transmission",
      categories: [],
      available_tags: ["linux"],
      supports_categories: false,
      supports_tags: true,
    };

    const onSelectClient = vi.fn();
    const onBulkAction = vi.fn().mockResolvedValue(true);

    const { rerender } = render(
      <DownloadsQueueDrawer
        open={true}
        onClose={vi.fn()}
        clientName="qBittorrent"
        activeClient={qbClient}
        clients={[qbClient, trClient]}
        selectedClientId="qb-main"
        onSelectClient={onSelectClient}
        torrents={sampleTorrents}
        loading={false}
        error={null}
        actionPendingHashes={new Set()}
        onRefresh={vi.fn()}
        onAction={vi.fn().mockResolvedValue(true)}
        onBulkAction={onBulkAction}
      />
    );

    // Inline client switcher rendered when 2+ clients exist
    const clientSelect = screen.getByRole("combobox", {
      name: /Select download client/i,
    });
    expect(clientSelect).toHaveValue("qb-main");

    // Select all visible tri-state checkbox
    const selectAllCheckbox = screen.getByRole("checkbox", {
      name: /Select all visible torrents/i,
    }) as HTMLInputElement;
    expect(selectAllCheckbox.checked).toBe(false);
    expect(selectAllCheckbox.indeterminate).toBe(false);

    // Select 1 item -> indeterminate
    fireEvent.click(screen.getAllByRole("checkbox")[1]!);
    expect(selectAllCheckbox.checked).toBe(false);
    expect(selectAllCheckbox.indeterminate).toBe(true);

    // Click select all visible -> all 3 selected
    fireEvent.click(selectAllCheckbox);
    expect(selectAllCheckbox.checked).toBe(true);
    expect(await screen.findByText("3 selected")).toBeInTheDocument();

    // Filter by category "movies" -> only 1 visible, bulk bar scoped to 1 selected
    const categorySelect = screen.getByRole("combobox", {
      name: /^Category$/i,
    });
    fireEvent.change(categorySelect, { target: { value: "movies" } });
    expect(screen.getByText(/Select all visible \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText("1 selected")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Pause$/i }));
    await waitFor(() => {
      expect(onBulkAction).toHaveBeenCalledWith(["aaa111"], "pause", undefined);
    });

    // Clicking select-all again deselects all visible
    fireEvent.click(selectAllCheckbox);
    expect(screen.queryByText(/selected$/i)).not.toBeInTheDocument();

    // Filter by Uncategorized
    fireEvent.change(categorySelect, {
      target: { value: "__uncategorized__" },
    });
    expect(screen.getByText(/Ubuntu\.24\.04/)).toBeInTheDocument();
    expect(screen.queryByText(/Dune\.Part\.Two/)).not.toBeInTheDocument();

    // Combine with tag "4k" -> zero matches -> Reset filters button restores focus to queue search input
    const tagSelect = screen.getByRole("combobox", {
      name: /^Tags$/i,
    });
    fireEvent.change(tagSelect, { target: { value: "4k" } });
    expect(
      screen.getByText(/No torrents match the current filters/i)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Reset filters/i }));
    expect(screen.getByText(/Select all visible \(3\)/i)).toBeInTheDocument();
    const queueSearchInput = screen.getByRole("searchbox", {
      name: /filter download queue by name/i,
    });
    await waitFor(() => expect(document.activeElement).toBe(queueSearchInput));

    // Switch client in header -> calls onSelectClient
    fireEvent.change(clientSelect, { target: { value: "tr-box" } });
    expect(onSelectClient).toHaveBeenCalledWith("tr-box");

    // Re-render with Transmission activeClient -> hides Category, shows Labels
    rerender(
      <DownloadsQueueDrawer
        open={true}
        onClose={vi.fn()}
        clientName="Transmission"
        activeClient={trClient}
        clients={[qbClient, trClient]}
        selectedClientId="tr-box"
        onSelectClient={onSelectClient}
        torrents={sampleTorrents}
        loading={false}
        error={null}
        actionPendingHashes={new Set()}
        onRefresh={vi.fn()}
        onAction={vi.fn().mockResolvedValue(true)}
        onBulkAction={onBulkAction}
      />
    );

    expect(
      screen.queryByRole("combobox", {
        name: /^Category$/i,
      })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("combobox", {
        name: /^Labels$/i,
      })
    ).toBeInTheDocument();
  });

  it("keeps static client header text when only 1 client is configured", () => {
    const singleClient: DownloadClientInfo = {
      id: "qb-only",
      type: "qbittorrent",
      name: "qBittorrent Solo",
      configured: true,
      reachable: true,
      categories: [],
      category_save_paths: {},
      available_tags: [],
      default_save_path: null,
      default_category: null,
      default_tags: [],
      default_paused: false,
      supports_categories: false,
      supports_tags: false,
      supports_paused: true,
      supports_save_path: false,
    };

    render(
      <DownloadsQueueDrawer
        open={true}
        onClose={vi.fn()}
        clientName="qBittorrent Solo"
        activeClient={singleClient}
        clients={[singleClient]}
        selectedClientId="qb-only"
        onSelectClient={vi.fn()}
        torrents={sampleTorrents}
        loading={false}
        error={null}
        actionPendingHashes={new Set()}
        onRefresh={vi.fn()}
        onAction={vi.fn().mockResolvedValue(true)}
      />
    );

    expect(
      screen.queryByRole("combobox", { name: /Select download client/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/qBittorrent Solo · 3 torrents/i)
    ).toBeInTheDocument();
  });

  it("announces new virtualized torrent errors assertively once per info_hash without inline card alert roles", async () => {
    const erroredTorrent: DownloadTorrentItem = {
      ...sampleTorrents[0]!,
      state: "error",
      error_message: "Disk full on /downloads",
    };

    const { rerender } = render(
      <LiveAnnouncerProvider>
        <DownloadsQueueDrawer
          open={true}
          onClose={vi.fn()}
          clientName="qBittorrent"
          torrents={[erroredTorrent]}
          loading={false}
          error={null}
          actionPendingHashes={new Set()}
          onRefresh={vi.fn()}
          onAction={vi.fn().mockResolvedValue(true)}
        />
      </LiveAnnouncerProvider>
    );

    // Visual error banner is shown inside the card without inline role="alert"
    expect(screen.getByText("Disk full on /downloads")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    const assertiveRegion = document.querySelector(
      '[data-live-announcer] [role="alert"]'
    );
    expect(assertiveRegion).not.toBeNull();
    await waitFor(() => {
      expect(assertiveRegion).toHaveTextContent(
        `${erroredTorrent.name}: Disk full on /downloads`
      );
    });

    // Re-rendering with the same error_message does not add inline alerts
    rerender(
      <LiveAnnouncerProvider>
        <DownloadsQueueDrawer
          open={true}
          onClose={vi.fn()}
          clientName="qBittorrent"
          torrents={[{ ...erroredTorrent }]}
          loading={false}
          error={null}
          actionPendingHashes={new Set()}
          onRefresh={vi.fn()}
          onAction={vi.fn().mockResolvedValue(true)}
        />
      </LiveAnnouncerProvider>
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    // Updating to a new error_message announces the updated failure
    rerender(
      <LiveAnnouncerProvider>
        <DownloadsQueueDrawer
          open={true}
          onClose={vi.fn()}
          clientName="qBittorrent"
          torrents={[
            { ...erroredTorrent, error_message: "Tracker unreachable" },
          ]}
          loading={false}
          error={null}
          actionPendingHashes={new Set()}
          onRefresh={vi.fn()}
          onAction={vi.fn().mockResolvedValue(true)}
        />
      </LiveAnnouncerProvider>
    );
    await waitFor(() => {
      expect(assertiveRegion).toHaveTextContent(
        `${erroredTorrent.name}: Tracker unreachable`
      );
    });
  });
});
