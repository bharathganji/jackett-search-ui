import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { SavedTorrent } from "@/hooks/useSavedTorrents";

import { SavedTorrentCard } from "./SavedTorrentCard";

const sampleSaved: SavedTorrent = {
  savedKey: "hash-1",
  savedAt: "2026-01-01T00:00:00.000Z",
  Title: "Dune.Part.Two.2024.2160p",
  Year: 2024,
  IndexerId: "1337x",
  Size: 20_000_000_000,
  Seeders: 120,
  Leechers: 5,
  InfoHash: "hash-1",
  MagnetUri: "magnet:?xt=urn:btih:hash-1",
  Link: "https://example.com/1.torrent",
  Details: "https://example.com/details/1",
  collection: "Sci-Fi",
  tags: ["4k"],
};

describe("SavedTorrentCard", () => {
  it("renders collection/tags, triggers inspect details, and saves edited metadata", async () => {
    const user = userEvent.setup();
    const onInspectDetails = vi.fn();
    const onUpdateMeta = vi.fn();

    render(
      <SavedTorrentCard
        item={sampleSaved}
        onRemove={vi.fn()}
        onCopySingle={vi.fn()}
        onInspectDetails={onInspectDetails}
        onUpdateMeta={onUpdateMeta}
      />
    );

    expect(screen.getByText("Sci-Fi")).toBeInTheDocument();
    expect(screen.getByText("#4k")).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /inspect details for dune/i })
    );
    expect(onInspectDetails).toHaveBeenCalledWith(
      sampleSaved,
      expect.any(HTMLElement)
    );

    await user.click(
      screen.getByRole("button", { name: /organize collection and tags/i })
    );
    const colInput = screen.getByLabelText(/^collection$/i);
    const tagsInput = screen.getByLabelText(/^tags \(comma-separated\)$/i);
    expect(colInput).toHaveAccessibleDescription(sampleSaved.Title);
    expect(tagsInput).toHaveAccessibleDescription(sampleSaved.Title);
    await user.clear(colInput);
    await user.type(colInput, "Movies");
    await user.clear(tagsInput);
    await user.type(tagsInput, "hdr, remux");
    await user.click(screen.getByRole("button", { name: /^save$/i }));

    expect(onUpdateMeta).toHaveBeenCalledWith("hash-1", {
      collection: "Movies",
      tags: ["hdr", "remux"],
    });
  });
});
