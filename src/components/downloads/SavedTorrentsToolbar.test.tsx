import { createRef } from "react";

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { SavedTorrent } from "@/hooks/useSavedTorrents";

import { SavedTorrentsToolbar } from "./SavedTorrentsToolbar";

const item1: SavedTorrent = {
  savedKey: "k1",
  savedAt: "2026-01-01T00:00:00.000Z",
  Title: "Movie.One.2025.1080p",
  Size: 2 * 1024 ** 3,
  Seeders: 50,
  Leechers: 10,
  IndexerId: "1337x",
  CategoryDesc: "Movies",
  MagnetUri: "magnet:?xt=urn:btih:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  Link: "",
  InfoHash: null,
  Year: 2025,
  Details: "",
  collection: "Movies",
};

const item2: SavedTorrent = {
  savedKey: "k2",
  savedAt: "2026-01-02T00:00:00.000Z",
  Title: "Movie.Two.2025.2160p",
  Size: 8 * 1024 ** 3,
  Seeders: 100,
  Leechers: 20,
  IndexerId: "1337x",
  CategoryDesc: "Movies",
  MagnetUri: "magnet:?xt=urn:btih:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  Link: "",
  InfoHash: null,
  Year: 2025,
  Details: "",
};

describe("SavedTorrentsToolbar", () => {
  it("invokes bulk actions, filter, sort, and collection selection", () => {
    const onSearchTextChange = vi.fn();
    const onSortModeChange = vi.fn();
    const onSelectCollection = vi.fn();
    const onBulkSendToClient = vi.fn();
    const onOpenCompare = vi.fn();
    const onCopyAllMagnets = vi.fn();
    const onExportTxt = vi.fn();
    const onClearAll = vi.fn();

    render(
      <SavedTorrentsToolbar
        totalCount={2}
        visibleTorrents={[item1, item2]}
        collections={["Movies"]}
        searchText=""
        onSearchTextChange={onSearchTextChange}
        sortMode="newest"
        onSortModeChange={onSortModeChange}
        selectedCollection={null}
        onSelectCollection={onSelectCollection}
        batchOverride={undefined}
        onBatchOverrideChange={vi.fn()}
        onBulkSendToClient={onBulkSendToClient}
        activeClientName="qBittorrent"
        batchSending={false}
        compareBtnRef={createRef<HTMLButtonElement>()}
        onOpenCompare={onOpenCompare}
        onCopyAllMagnets={onCopyAllMagnets}
        onExportTxt={onExportTxt}
        onClearAll={onClearAll}
      />
    );

    fireEvent.click(
      screen.getByRole("button", { name: /send all to qbittorrent/i })
    );
    expect(onBulkSendToClient).toHaveBeenCalledWith([item1, item2]);

    fireEvent.click(screen.getByRole("button", { name: /compare/i }));
    expect(onOpenCompare).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /copy all magnets/i }));
    expect(onCopyAllMagnets).toHaveBeenCalledWith([item1, item2]);

    fireEvent.click(screen.getByRole("button", { name: /^export$/i }));
    fireEvent.click(
      screen.getByRole("menuitem", { name: /magnets \(\.txt\)/i })
    );
    expect(onExportTxt).toHaveBeenCalledWith(
      [item1, item2],
      "jackett-saved-magnets.txt"
    );

    fireEvent.click(screen.getByRole("button", { name: /clear all/i }));
    expect(onClearAll).toHaveBeenCalledTimes(1);

    fireEvent.change(screen.getByLabelText(/filter saved torrents/i), {
      target: { value: "2160p" },
    });
    expect(onSearchTextChange).toHaveBeenCalledWith("2160p");

    fireEvent.change(screen.getByLabelText(/sort saved torrents/i), {
      target: { value: "seeders" },
    });
    expect(onSortModeChange).toHaveBeenCalledWith("seeders");

    fireEvent.click(screen.getByRole("button", { name: "Movies" }));
    expect(onSelectCollection).toHaveBeenCalledWith("Movies");
  });
});
