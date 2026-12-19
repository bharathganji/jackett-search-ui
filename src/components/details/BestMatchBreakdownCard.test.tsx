import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BUILT_IN_QUALITY_PROFILES } from "@/lib/qualityProfiles";
import type { JackettSearchResult } from "@/types/search";

import { BestMatchBreakdownCard } from "./BestMatchBreakdownCard";

const sampleResult: JackettSearchResult = {
  Title: "Blade.Runner.2049.2160p.UHD.BluRay.REMUX.DV.Atmos.HEVC-Framestor",
  IndexerId: "tracker-a",
  Link: "https://example.com/a.torrent",
  Details: "https://example.com/details",
  Size: 60 * 1024 ** 3,
  Seeders: 25,
  Leechers: 2,
  CategoryDesc: "Movies",
  Relevance: 0.95,
  DownloadVolumeFactor: 0,
  InfoHash: "h1",
  Year: 2017,
};

describe("BestMatchBreakdownCard", () => {
  it("renders profile label, total score, and matching factors", () => {
    const profile = BUILT_IN_QUALITY_PROFILES[1]!;
    render(<BestMatchBreakdownCard result={sampleResult} profile={profile} />);

    expect(
      screen.getByRole("region", { name: /Best Match score breakdown/i })
    ).toBeInTheDocument();
    expect(screen.getByText(new RegExp(profile.label))).toBeInTheDocument();
    expect(screen.getByText("2160p")).toBeInTheDocument();
    expect(screen.getByText("REMUX")).toBeInTheDocument();
    expect(screen.getByText("Freeleech")).toBeInTheDocument();
  });
});
