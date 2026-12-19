import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { CompareMirrorSelector } from "./CompareMirrorSelector";

function makeMirror(
  indexerId: string,
  seeders: number,
  freeleech = false
): JackettSearchResult {
  return {
    Title: "Movie.2024.1080p",
    IndexerId: indexerId,
    Link: `https://example.com/${indexerId}.torrent`,
    Details: "https://example.com/details",
    Size: 5 * 1024 ** 3,
    Seeders: seeders,
    Leechers: 1,
    DownloadVolumeFactor: freeleech ? 0 : 1,
    InfoHash: "h1",
    Year: 2024,
  };
}

describe("CompareMirrorSelector", () => {
  it("renders plain indexer text when only one mirror exists", () => {
    render(
      <CompareMirrorSelector
        mirrors={[makeMirror("tracker-a", 12)]}
        selectedIndex={0}
        onSelect={vi.fn()}
        itemTitle="Movie"
      />
    );
    expect(screen.getByText("tracker-a")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("renders interactive mirror selector when multiple mirrors exist", () => {
    const onSelect = vi.fn();
    render(
      <CompareMirrorSelector
        mirrors={[
          makeMirror("tracker-a", 12, false),
          makeMirror("tracker-b", 45, true),
        ]}
        selectedIndex={0}
        onSelect={onSelect}
        itemTitle="Movie"
      />
    );

    const select = screen.getByRole("combobox", {
      name: /Select mirror for Movie/i,
    });
    fireEvent.change(select, { target: { value: "1" } });
    expect(onSelect).toHaveBeenCalledWith(1);
  });
});
