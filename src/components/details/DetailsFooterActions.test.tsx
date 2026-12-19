import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { DownloadClientInfo } from "@/lib/api";
import type { DownloadRoutingContext } from "@/lib/downloadRouting";
import type { JackettSearchResult } from "@/types/search";

import { DetailsFooterActions } from "./DetailsFooterActions";

const sampleResult: JackettSearchResult = {
  Title: "Dune.2024.2160p",
  IndexerId: "1337x",
  Size: 4 * 1024 ** 3,
  Seeders: 100,
  Leechers: 5,
  InfoHash: "aaa111",
  Year: 2024,
  Category: [2045],
  MagnetUri: "magnet:?xt=urn:btih:aaa111",
  Link: "https://example.com/1",
  Details: "https://example.com/details/1",
};

const clientA: DownloadClientInfo = {
  id: "qb-main",
  type: "qbittorrent",
  name: "qBittorrent",
  configured: true,
  reachable: true,
  categories: ["movies", "tv"],
  category_save_paths: { movies: "/data/movies" },
  available_tags: ["4k"],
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
  supports_categories: false,
  categories: [],
};

function makeRouting(client: DownloadClientInfo): DownloadRoutingContext {
  return {
    activeClient: client,
    prefs: { category: "", tags: null, paused: null, savePath: "" },
    routingRules: {},
  };
}

describe("DetailsFooterActions", () => {
  it("resets sendOverride when downloadRouting.activeClient.id changes", async () => {
    const user = userEvent.setup();
    const onSendToClient = vi.fn();

    const { rerender } = render(
      <DetailsFooterActions
        result={sampleResult}
        activeMirror={sampleResult}
        magnetUri={sampleResult.MagnetUri ?? null}
        proxiedDownloadLink={null}
        safeDetailsUrl="https://example.com/details/1"
        canSend={true}
        isSending={false}
        isSent={false}
        copiedMagnet={false}
        isSaved={false}
        activeClientName="qBittorrent"
        downloadRouting={makeRouting(clientA)}
        onSendToClient={onSendToClient}
        onCopyMagnet={vi.fn()}
        onToggleSave={vi.fn()}
      />
    );

    // Open destination override popover and set category to "tv"
    await user.click(screen.getByRole("button", { name: /movies/i }));
    const categorySelect = screen.getByLabelText(/category/i);
    await user.selectOptions(categorySelect, "tv");

    // Sending now passes the override
    await user.click(
      screen.getByRole("button", { name: /send to qBittorrent/i })
    );
    expect(onSendToClient).toHaveBeenLastCalledWith(
      sampleResult,
      undefined,
      expect.objectContaining({ category: "tv" })
    );

    // Switch active download client -> sendOverride resets
    rerender(
      <DetailsFooterActions
        result={sampleResult}
        activeMirror={sampleResult}
        magnetUri={sampleResult.MagnetUri ?? null}
        proxiedDownloadLink={null}
        safeDetailsUrl="https://example.com/details/1"
        canSend={true}
        isSending={false}
        isSent={false}
        copiedMagnet={false}
        isSaved={false}
        activeClientName="Transmission"
        downloadRouting={makeRouting(clientB)}
        onSendToClient={onSendToClient}
        onCopyMagnet={vi.fn()}
        onToggleSave={vi.fn()}
      />
    );

    await user.click(
      screen.getByRole("button", { name: /send to Transmission/i })
    );
    expect(onSendToClient).toHaveBeenLastCalledWith(sampleResult);
  });
});
