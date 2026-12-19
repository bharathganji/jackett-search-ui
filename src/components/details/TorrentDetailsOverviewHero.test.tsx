import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { getParsedRelease } from "@/lib/searchUtils";
import type { JackettSearchResult } from "@/types/search";

import { TorrentDetailsOverviewHero } from "./TorrentDetailsOverviewHero";

const sampleMirror: JackettSearchResult = {
  Title: "Dune.2021.2160p.BluRay.HEVC-Framestor",
  IndexerId: "tracker-a",
  Link: "https://example.com/a.torrent",
  Details: "https://example.com/details",
  Size: 40 * 1024 ** 3,
  Seeders: 30,
  Leechers: 1,
  InfoHash: "abc",
  Year: 2021,
  CategoryDesc: "Movies",
  DownloadVolumeFactor: 0,
  UploadVolumeFactor: 2,
};

describe("TorrentDetailsOverviewHero", () => {
  it("renders title, badges, and triggers release group filter callback", () => {
    const onFilterReleaseGroup = vi.fn();
    const onClose = vi.fn();

    render(
      <TorrentDetailsOverviewHero
        activeMirror={sampleMirror}
        posterUrl={null}
        posterFailed={false}
        onPosterError={vi.fn()}
        trackerType="private"
        parsed={getParsedRelease(sampleMirror)}
        liveStatus={{ label: "Seeding", tone: "success", title: "Seeding" }}
        isFreeleech={true}
        isHalfLeech={false}
        onFilterReleaseGroup={onFilterReleaseGroup}
        onClose={onClose}
      />
    );

    expect(screen.getByText(sampleMirror.Title)).toBeInTheDocument();
    expect(screen.getByText("Freeleech")).toBeInTheDocument();
    expect(screen.getByText("2x Upload")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /-Framestor/i }));
    expect(onFilterReleaseGroup).toHaveBeenCalledWith("Framestor");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
