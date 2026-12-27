import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { DownloadClientInfo, DownloadTorrentItem } from "@/lib/api";

import {
  DownloadQueueCard,
  type DownloadQueueCardActions,
  type DownloadQueueCardClientContext,
  type DownloadQueueCardInteraction,
} from "./DownloadQueueCard";

vi.mock("./QueueTorrentFilesPanel", () => ({
  QueueTorrentFilesPanel: ({ infoHash }: { infoHash: string }) => (
    <div data-testid="mock-files-panel">Files:{infoHash}</div>
  ),
}));

vi.mock("./QueueTorrentDiagnosticsPanel", () => ({
  QueueTorrentDiagnosticsPanel: ({ infoHash }: { infoHash: string }) => (
    <div data-testid="mock-diagnostics-panel">Diagnostics:{infoHash}</div>
  ),
}));

vi.mock("./QueueOrganizePopover", () => ({
  QueueOrganizePopover: ({ onClose }: { onClose: () => void }) => (
    <div data-testid="mock-organize-panel">
      <button type="button" onClick={onClose}>
        Close organize mock
      </button>
    </div>
  ),
}));

function makeTorrent(
  overrides: Partial<DownloadTorrentItem> = {}
): DownloadTorrentItem {
  return {
    info_hash: "AABBCCDD11223344",
    name: "Ubuntu 24.04 LTS",
    state: "downloading",
    progress: 0.65,
    size: 2_147_483_648,
    download_speed: 1_048_576,
    upload_speed: 65_536,
    eta: 120,
    category: "linux",
    tags: ["iso", "lts"],
    save_path: "/downloads/linux",
    ...overrides,
  };
}

function makeClient(
  overrides: Partial<DownloadClientInfo> = {}
): DownloadClientInfo {
  return {
    id: "qbt-1",
    type: "qbittorrent",
    name: "qBittorrent",
    configured: true,
    reachable: true,
    categories: ["linux", "movies"],
    category_save_paths: {},
    available_tags: ["iso", "lts"],
    default_save_path: "/downloads",
    default_category: "linux",
    default_tags: [],
    default_paused: false,
    supports_categories: true,
    supports_tags: true,
    supports_paused: true,
    supports_save_path: true,
    ...overrides,
  };
}

function makeActions(
  overrides: Partial<DownloadQueueCardActions> = {}
): DownloadQueueCardActions {
  return {
    onToggleSelect: vi.fn(),
    onTogglePauseResume: vi.fn(),
    onRecheck: vi.fn(),
    onReannounce: vi.fn(),
    onPriorityAction: vi.fn(),
    onUpdateMetadata: vi.fn().mockResolvedValue(true),
    onRefreshQueue: vi.fn(),
    onToggleConfirmRemove: vi.fn(),
    onConfirmRemove: vi.fn(),
    onCancelRemove: vi.fn(),
    onRegisterRemoveButton: vi.fn(),
    ...overrides,
  };
}

describe("DownloadQueueCard", () => {
  it("renders telemetry, progress bar, tags, error banner, and wires selection + core actions", () => {
    const item = makeTorrent({
      error_message: "Tracker connection timed out",
    });
    const actions = makeActions();
    const clientContext: DownloadQueueCardClientContext = {
      clientName: "qBittorrent",
      client: makeClient(),
    };
    const interaction: DownloadQueueCardInteraction = {
      isPending: false,
      isConfirmingRemove: false,
      isSelected: false,
    };

    render(
      <DownloadQueueCard
        item={item}
        index={0}
        clientContext={clientContext}
        interaction={interaction}
        actions={actions}
      />
    );

    expect(screen.getByText("Ubuntu 24.04 LTS")).toBeInTheDocument();
    expect(screen.getByText("65%")).toBeInTheDocument();
    expect(screen.getByText("iso, lts")).toBeInTheDocument();
    expect(
      screen.getByText(/Tracker connection timed out/)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("progressbar", { name: "Ubuntu 24.04 LTS progress" })
    ).toHaveAttribute("aria-valuenow", "65");

    fireEvent.click(
      screen.getByRole("checkbox", { name: "Select Ubuntu 24.04 LTS" })
    );
    expect(actions.onToggleSelect).toHaveBeenCalledWith("AABBCCDD11223344");

    fireEvent.click(screen.getByRole("button", { name: /Pause/i }));
    expect(actions.onTogglePauseResume).toHaveBeenCalledWith(
      "AABBCCDD11223344",
      false
    );

    fireEvent.click(screen.getByRole("button", { name: /Recheck/i }));
    expect(actions.onRecheck).toHaveBeenCalledWith("AABBCCDD11223344");

    fireEvent.click(screen.getByRole("button", { name: /Reannounce/i }));
    expect(actions.onReannounce).toHaveBeenCalledWith("AABBCCDD11223344");
  });

  it("renders paused/seeding progress styles and passes isPaused=true for paused items", () => {
    const actions = makeActions({ onToggleSelect: undefined });
    const { rerender } = render(
      <DownloadQueueCard
        item={makeTorrent({ state: "paused", progress: 0.4, tags: [] })}
        index={1}
        clientContext={{ clientName: "qBittorrent" }}
        interaction={{
          isPending: false,
          isConfirmingRemove: false,
          isSelected: true,
        }}
        actions={actions}
      />
    );

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Resume/i }));
    expect(actions.onTogglePauseResume).toHaveBeenCalledWith(
      "AABBCCDD11223344",
      true
    );

    rerender(
      <DownloadQueueCard
        item={makeTorrent({ state: "seeding", progress: 1 })}
        index={1}
        clientContext={{ clientName: "qBittorrent" }}
        interaction={{ isPending: false, isConfirmingRemove: false }}
        actions={actions}
      />
    );
    expect(screen.getByText("100%")).toBeInTheDocument();
  });

  it("toggles disclosure panels mutually exclusively and restores focus when organize closes", async () => {
    const actions = makeActions();
    render(
      <DownloadQueueCard
        item={makeTorrent()}
        index={0}
        clientContext={{ clientName: "qBittorrent", client: makeClient() }}
        interaction={{ isPending: false, isConfirmingRemove: false }}
        actions={actions}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Files/i }));
    expect(await screen.findByTestId("mock-files-panel")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Trackers and swarm/i })
    );
    expect(
      await screen.findByTestId("mock-diagnostics-panel")
    ).toBeInTheDocument();
    expect(screen.queryByTestId("mock-files-panel")).not.toBeInTheDocument();

    const organizeBtn = screen.getByRole("button", { name: /Organize/i });
    fireEvent.click(organizeBtn);
    expect(
      await screen.findByTestId("mock-organize-panel")
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId("mock-diagnostics-panel")
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Close organize mock" })
    );
    await waitFor(() => {
      expect(
        screen.queryByTestId("mock-organize-panel")
      ).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(organizeBtn).toHaveFocus();
    });
  });

  it("renders inline remove confirmation when isConfirmingRemove is true", () => {
    const actions = makeActions();
    render(
      <DownloadQueueCard
        item={makeTorrent()}
        index={2}
        clientContext={{ clientName: "qBittorrent" }}
        interaction={{ isPending: false, isConfirmingRemove: true }}
        actions={actions}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Remove torrent/i }));
    expect(actions.onConfirmRemove).toHaveBeenCalledWith(
      "AABBCCDD11223344",
      "aabbccdd11223344",
      false,
      2
    );

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(actions.onCancelRemove).toHaveBeenCalledWith("aabbccdd11223344");
  });
});
