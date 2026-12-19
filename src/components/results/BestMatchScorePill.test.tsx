import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BUILT_IN_QUALITY_PROFILES } from "@/lib/qualityProfiles";
import type { JackettSearchResult } from "@/types/search";

import { BestMatchScorePill } from "./BestMatchScorePill";

const sampleResult: JackettSearchResult = {
  Title: "Dune.2021.1080p.BluRay.x264-SPARKS",
  IndexerId: "tracker-a",
  Link: "https://example.com/a.torrent",
  Details: "https://example.com/details",
  Size: 10 * 1024 ** 3,
  Seeders: 50,
  Leechers: 3,
  CategoryDesc: "Movies",
  Relevance: 0.9,
  DownloadVolumeFactor: 0,
  InfoHash: "h1",
  Year: 2021,
};

describe("BestMatchScorePill", () => {
  it("renders score pill and opens factor breakdown popover on click", () => {
    const profile = BUILT_IN_QUALITY_PROFILES[0]!;
    render(<BestMatchScorePill result={sampleResult} profile={profile} />);

    const trigger = screen.getByRole("button", {
      name: /Best Match score/i,
    });
    expect(trigger).toBeInTheDocument();

    fireEvent.click(trigger);

    expect(
      screen.getByRole("dialog", { name: /Best Match score breakdown/i })
    ).toBeInTheDocument();
    expect(screen.getByText(profile.label)).toBeInTheDocument();
    expect(screen.getByText("1080p")).toBeInTheDocument();
    expect(screen.getByText("Freeleech")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /Close score breakdown/i })
    );
    expect(
      screen.queryByRole("dialog", { name: /Best Match score breakdown/i })
    ).not.toBeInTheDocument();
  });
});
