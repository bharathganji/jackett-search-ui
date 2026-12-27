import { useState } from "react";

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { SavedTorrent } from "@/hooks/useSavedTorrents";
import type { DownloadClientInfo } from "@/lib/api";
import type { DownloadRoutingContext } from "@/lib/downloadRouting";
import type { LiveStatusBadge } from "@/lib/downloadStatus";

import { SavedTorrentsDrawer } from "./SavedTorrentsDrawer";

vi.mock("react-virtuoso", () => ({
  Virtuoso: ({
    data = [],
    itemContent,
  }: {
    data?: unknown[];
    itemContent?: (index: number, item: unknown) => React.ReactNode;
  }) => (
    <div data-testid="virtuoso-saved-list">
      {data.map((item, idx) => (
        <div key={idx}>{itemContent?.(idx, item)}</div>
      ))}
    </div>
  ),
}));

const clientA: DownloadClientInfo = {
  id: "qb-main",
  type: "qbittorrent",
  name: "qBittorrent",
  configured: true,
  reachable: true,
  categories: ["movies", "tv"],
  category_save_paths: {},
  available_tags: [],
  default_save_path: "/data/downloads",
  default_category: "movies",
  default_tags: [],
  default_paused: false,
  supports_categories: true,
  supports_tags: true,
  supports_paused: true,
  supports_save_path: true,
};

const clientB: DownloadClientInfo = {
  ...clientA,
  id: "tr-main",
  type: "transmission",
  name: "Transmission",
};

function makeRouting(client: DownloadClientInfo): DownloadRoutingContext {
  return {
    activeClient: client,
    prefs: { category: "", tags: null, paused: null, savePath: "" },
    routingRules: {},
  };
}

function makeSavedItem(index: number): SavedTorrent {
  return {
    savedKey: `saved-hash-${index}`,
    savedAt: new Date(Date.now() - index * 1000).toISOString(),
    Title: `Saved.Release.${index}.2024.1080p`,
    IndexerId: `tracker-${index}`,
    Size: index * 2_000_000_000,
    Seeders: 40 + index,
    Leechers: 3,
    InfoHash: `saved-hash-${index}`,
    Year: 2024,
    MagnetUri: `magnet:?xt=urn:btih:000000000000000000000000000000000000000${index}`,
    Link: `https://tracker-${index}.example/${index}.torrent`,
    Details: `https://tracker-${index}.example/details/${index}`,
  };
}

describe("SavedTorrentsDrawer", () => {
  it("renders saved items with unique action labels, disables bulk send when batchSending, and stacks Compare modal", async () => {
    const user = userEvent.setup();
    const items = [makeSavedItem(1), makeSavedItem(2)];
    const onRemove = vi.fn();
    const onClearAll = vi.fn();
    const onCopySingle = vi.fn();
    const onBulkSendToClient = vi.fn();

    const { rerender } = render(
      <SavedTorrentsDrawer
        open={true}
        savedTorrents={items}
        onClose={vi.fn()}
        onRemove={onRemove}
        onClearAll={onClearAll}
        onCopySingle={onCopySingle}
        onCopyAllMagnets={vi.fn()}
        onExportTxt={vi.fn()}
        onSendToClient={vi.fn()}
        onBulkSendToClient={onBulkSendToClient}
        activeClientName="qBittorrent"
        batchSending={false}
      />
    );

    expect(
      screen.getByRole("dialog", { name: /saved torrents/i })
    ).toBeInTheDocument();

    // Unique per-item action labels include item title
    const copyButtons = screen.getAllByRole("button", {
      name: /copy magnet for saved\.release\.\d+/i,
    });
    expect(copyButtons).toHaveLength(2);
    await user.click(copyButtons[0]!);
    expect(onCopySingle).toHaveBeenCalledWith("magnet", items[0]!.MagnetUri);

    // Bulk send button invokes handler
    const bulkSendBtn = screen.getByRole("button", {
      name: /send all to qBittorrent/i,
    });
    expect(bulkSendBtn).not.toBeDisabled();
    await user.click(bulkSendBtn);
    expect(onBulkSendToClient).toHaveBeenCalledWith(items);

    // Open nested Compare modal
    await user.click(screen.getByRole("button", { name: /^compare/i }));
    expect(
      await screen.findByRole("dialog", { name: /compare torrents/i })
    ).toBeInTheDocument();

    // Escape closes nested Compare modal first, leaving SavedTorrentsDrawer open
    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("dialog", { name: /compare torrents/i })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("dialog", { name: /saved torrents/i })
    ).toBeInTheDocument();

    // When batchSending=true, bulk send button is disabled with aria-busy
    rerender(
      <SavedTorrentsDrawer
        open={true}
        savedTorrents={items}
        onClose={vi.fn()}
        onRemove={onRemove}
        onClearAll={onClearAll}
        onCopySingle={onCopySingle}
        onCopyAllMagnets={vi.fn()}
        onExportTxt={vi.fn()}
        onSendToClient={vi.fn()}
        onBulkSendToClient={onBulkSendToClient}
        activeClientName="qBittorrent"
        batchSending={true}
      />
    );

    const busySendBtn = screen.getByRole("button", {
      name: /sending to qBittorrent\.\.\./i,
    });
    expect(busySendBtn).not.toBeDisabled();
    expect(busySendBtn).toHaveAttribute("aria-disabled", "true");
    expect(busySendBtn).toHaveAttribute("aria-busy", "true");

    // Clear all invokes onClearAll
    await user.click(screen.getByRole("button", { name: /clear all/i }));
    expect(onClearAll).toHaveBeenCalledTimes(1);
  });

  it("filters out already-sent items on bulk send and falls back to all when every item is sent", async () => {
    const user = userEvent.setup();
    const items = [makeSavedItem(1), makeSavedItem(2)];
    const onBulkSendToClient = vi.fn();

    const { rerender } = render(
      <SavedTorrentsDrawer
        open={true}
        savedTorrents={items}
        onClose={vi.fn()}
        onRemove={vi.fn()}
        onClearAll={vi.fn()}
        onCopySingle={vi.fn()}
        onCopyAllMagnets={vi.fn()}
        onExportTxt={vi.fn()}
        onSendToClient={vi.fn()}
        onBulkSendToClient={onBulkSendToClient}
        activeClientName="qBittorrent"
        sentKeys={new Set(["saved-hash-1"])}
      />
    );

    await user.click(
      screen.getByRole("button", { name: /send all to qBittorrent/i })
    );
    expect(onBulkSendToClient).toHaveBeenLastCalledWith([items[1]]);

    // When all items are already sent, falls back to sending all items
    rerender(
      <SavedTorrentsDrawer
        open={true}
        savedTorrents={items}
        onClose={vi.fn()}
        onRemove={vi.fn()}
        onClearAll={vi.fn()}
        onCopySingle={vi.fn()}
        onCopyAllMagnets={vi.fn()}
        onExportTxt={vi.fn()}
        onSendToClient={vi.fn()}
        onBulkSendToClient={onBulkSendToClient}
        activeClientName="qBittorrent"
        sentKeys={new Set(["saved-hash-1", "saved-hash-2"])}
      />
    );
    await user.click(
      screen.getByRole("button", { name: /send all to qBittorrent/i })
    );
    expect(onBulkSendToClient).toHaveBeenLastCalledWith(items);
  });

  it("resets batchOverride when downloadRouting.activeClient.id changes", async () => {
    const user = userEvent.setup();
    const items = [makeSavedItem(1), makeSavedItem(2)];
    const onBulkSendToClient = vi.fn();

    const { rerender } = render(
      <SavedTorrentsDrawer
        open={true}
        savedTorrents={items}
        onClose={vi.fn()}
        onRemove={vi.fn()}
        onClearAll={vi.fn()}
        onCopySingle={vi.fn()}
        onCopyAllMagnets={vi.fn()}
        onExportTxt={vi.fn()}
        onSendToClient={vi.fn()}
        onBulkSendToClient={onBulkSendToClient}
        activeClientName="qBittorrent"
        downloadRouting={makeRouting(clientA)}
      />
    );

    await user.click(
      await screen.findByRole("button", { name: /default → movies/i })
    );
    await user.click(screen.getByLabelText(/start all paused/i));

    await user.click(
      screen.getByRole("button", { name: /send all to qBittorrent/i })
    );
    expect(onBulkSendToClient).toHaveBeenLastCalledWith(
      items,
      expect.objectContaining({ paused: true })
    );

    rerender(
      <SavedTorrentsDrawer
        open={true}
        savedTorrents={items}
        onClose={vi.fn()}
        onRemove={vi.fn()}
        onClearAll={vi.fn()}
        onCopySingle={vi.fn()}
        onCopyAllMagnets={vi.fn()}
        onExportTxt={vi.fn()}
        onSendToClient={vi.fn()}
        onBulkSendToClient={onBulkSendToClient}
        activeClientName="Transmission"
        downloadRouting={makeRouting(clientB)}
      />
    );

    await user.click(
      screen.getByRole("button", { name: /send all to Transmission/i })
    );
    expect(onBulkSendToClient).toHaveBeenLastCalledWith(items);
  });

  it("restores focus to the next remove button when removing a virtualized saved item and renders liveBadgeByHash", async () => {
    const user = userEvent.setup();
    const initialItems = [makeSavedItem(1), makeSavedItem(2), makeSavedItem(3)];
    const liveBadgeByHash = new Map<string, LiveStatusBadge>([
      [
        "saved-hash-1",
        { label: "Seeding", tone: "success", title: "Seeding (100%)" },
      ],
    ]);

    function StatefulWrapper() {
      const [items, setItems] = useState(initialItems);
      return (
        <SavedTorrentsDrawer
          open={true}
          savedTorrents={items}
          onClose={vi.fn()}
          onRemove={(key) =>
            setItems((prev) => prev.filter((item) => item.savedKey !== key))
          }
          onClearAll={vi.fn()}
          onCopySingle={vi.fn()}
          onCopyAllMagnets={vi.fn()}
          onExportTxt={vi.fn()}
          liveBadgeByHash={liveBadgeByHash}
        />
      );
    }

    render(<StatefulWrapper />);
    expect(screen.getByText("Seeding")).toBeInTheDocument();

    const removeFirst = screen.getByRole("button", {
      name: /remove saved\.release\.1\.2024\.1080p from saved/i,
    });
    await user.click(removeFirst);

    const removeSecond = screen.getByRole("button", {
      name: /remove saved\.release\.2\.2024\.1080p from saved/i,
    });
    await waitFor(() => {
      expect(document.activeElement).toBe(removeSecond);
    });
  });
});
