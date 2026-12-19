import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { DownloadClientInfo } from "@/lib/api";
import type { DownloadRoutingContext } from "@/lib/downloadRouting";
import type { JackettSearchResult } from "@/types/search";

import { BulkActionBar } from "./BulkActionBar";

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

const sampleResults: JackettSearchResult[] = [
  {
    Title: "Dune.2024.1080p",
    IndexerId: "1337x",
    Size: 4 * 1024 ** 3,
    Seeders: 100,
    Leechers: 5,
    InfoHash: "aaa111",
    Year: 2024,
    MagnetUri: "magnet:?xt=urn:btih:aaa111",
    Link: "https://example.com/1",
    Details: "https://example.com/details/1",
  },
  {
    Title: "Arrival.2016.1080p",
    IndexerId: "yts",
    Size: 3 * 1024 ** 3,
    Seeders: 80,
    Leechers: 2,
    InfoHash: "bbb222",
    Year: 2016,
    MagnetUri: "magnet:?xt=urn:btih:bbb222",
    Link: "https://example.com/2",
    Details: "https://example.com/details/2",
  },
];

describe("BulkActionBar", () => {
  it("sets --sticky-bar-height when visible, clears it on unmount, and wires bulk actions", async () => {
    const user = userEvent.setup();
    const onBulkCopyMagnets = vi.fn();
    const onClearSelection = vi.fn();

    const { unmount } = render(
      <BulkActionBar
        selectedVisibleResults={sampleResults}
        batchSending={false}
        compareBtnRef={{ current: null }}
        onOpenCompare={vi.fn()}
        onBulkCopyMagnets={onBulkCopyMagnets}
        onClearSelection={onClearSelection}
        announcePolite={vi.fn()}
      />
    );

    expect(
      document.documentElement.style.getPropertyValue("--sticky-bar-height")
    ).toBe("5rem");

    await user.click(screen.getByRole("button", { name: /Copy magnets/i }));
    expect(onBulkCopyMagnets).toHaveBeenCalledWith(sampleResults);

    await user.click(screen.getByRole("button", { name: /Clear selection/i }));
    expect(onClearSelection).toHaveBeenCalledTimes(1);

    unmount();
    expect(
      document.documentElement.style.getPropertyValue("--sticky-bar-height")
    ).toBe("");
  });

  it("resets batchOverride when downloadRouting.activeClient.id changes", async () => {
    const user = userEvent.setup();
    const onBulkSendToClient = vi.fn();

    const { rerender } = render(
      <BulkActionBar
        selectedVisibleResults={sampleResults}
        batchSending={false}
        activeClientName="qBittorrent"
        downloadRouting={makeRouting(clientA)}
        compareBtnRef={{ current: null }}
        onBulkSendToClient={onBulkSendToClient}
        onOpenCompare={vi.fn()}
        onClearSelection={vi.fn()}
        announcePolite={vi.fn()}
      />
    );

    // Open batch routing popover and toggle "Start all paused for this batch"
    await user.click(screen.getByRole("button", { name: /default → movies/i }));
    const pausedCheckbox = screen.getByLabelText(/start all paused/i);
    await user.click(pausedCheckbox);

    await user.click(
      screen.getByRole("button", { name: /send 2 to qBittorrent/i })
    );
    expect(onBulkSendToClient).toHaveBeenLastCalledWith(
      sampleResults,
      expect.objectContaining({ paused: true })
    );

    // Switch active download client -> batchOverride resets
    rerender(
      <BulkActionBar
        selectedVisibleResults={sampleResults}
        batchSending={false}
        activeClientName="Transmission"
        downloadRouting={makeRouting(clientB)}
        compareBtnRef={{ current: null }}
        onBulkSendToClient={onBulkSendToClient}
        onOpenCompare={vi.fn()}
        onClearSelection={vi.fn()}
        announcePolite={vi.fn()}
      />
    );

    await user.click(
      screen.getByRole("button", { name: /send 2 to Transmission/i })
    );
    expect(onBulkSendToClient).toHaveBeenLastCalledWith(sampleResults);
  });
});
