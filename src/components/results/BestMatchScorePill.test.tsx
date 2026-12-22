import { useState } from "react";

import { fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";

import * as qualityProfilesModule from "@/lib/qualityProfiles";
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
  it("renders score pill and opens factor breakdown popover on click", async () => {
    const profile = BUILT_IN_QUALITY_PROFILES[0]!;
    render(<BestMatchScorePill result={sampleResult} profile={profile} />);

    const trigger = screen.getByRole("button", {
      name: /Best Match score/i,
    });
    expect(trigger).toBeInTheDocument();

    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog", {
      name: /Best Match score breakdown/i,
    });
    expect(dialog).toBeInTheDocument();
    const factorList = screen.getByRole("list", {
      name: "Score breakdown factors",
    });
    expect(factorList).toHaveAttribute("tabindex", "0");
    expect(screen.getByText(profile.label)).toBeInTheDocument();
    expect(screen.getByText("1080p")).toBeInTheDocument();
    expect(screen.getByText("Freeleech")).toBeInTheDocument();

    const axeResults = await axe.run(dialog);
    expect(axeResults.violations).toHaveLength(0);

    fireEvent.click(
      screen.getByRole("button", { name: /Close score breakdown/i })
    );
    expect(
      screen.queryByRole("dialog", { name: /Best Match score breakdown/i })
    ).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("defers explainQualityProfileScore until opened and skips recomputing on unrelated parent re-renders", () => {
    const profile = BUILT_IN_QUALITY_PROFILES[0]!;
    const scoreSpy = vi.spyOn(
      qualityProfilesModule,
      "scoreResultForQualityProfile"
    );
    const explainSpy = vi.spyOn(
      qualityProfilesModule,
      "explainQualityProfileScore"
    );

    function Wrapper() {
      const [tick, setTick] = useState(0);
      return (
        <div>
          <button type="button" onClick={() => setTick((t) => t + 1)}>
            Rerender parent ({tick})
          </button>
          <BestMatchScorePill result={sampleResult} profile={profile} />
        </div>
      );
    }

    render(<Wrapper />);

    expect(scoreSpy).toHaveBeenCalledTimes(1);
    expect(explainSpy).toHaveBeenCalledTimes(0);

    // Unrelated parent re-render should bail out via React.memo
    fireEvent.click(screen.getByRole("button", { name: /Rerender parent/i }));
    expect(scoreSpy).toHaveBeenCalledTimes(1);
    expect(explainSpy).toHaveBeenCalledTimes(0);

    // Opening the popover computes the breakdown once
    const trigger = screen.getByRole("button", { name: /Best Match score/i });
    fireEvent.click(trigger);
    expect(explainSpy).toHaveBeenCalledTimes(1);

    // Escape closes the popover and restores focus to trigger
    fireEvent.keyDown(document, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: /Best Match score breakdown/i })
    ).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    scoreSpy.mockRestore();
    explainSpy.mockRestore();
  });

  it("does not steal focus back to trigger on outside click dismissal", () => {
    const profile = BUILT_IN_QUALITY_PROFILES[0]!;
    render(
      <div>
        <button type="button">Outside target</button>
        <BestMatchScorePill result={sampleResult} profile={profile} />
      </div>
    );

    const trigger = screen.getByRole("button", { name: /Best Match score/i });
    const outsideButton = screen.getByRole("button", {
      name: "Outside target",
    });

    fireEvent.click(trigger);
    expect(
      screen.getByRole("dialog", { name: /Best Match score breakdown/i })
    ).toBeInTheDocument();

    outsideButton.focus();
    fireEvent.mouseDown(outsideButton);
    expect(
      screen.queryByRole("dialog", { name: /Best Match score breakdown/i })
    ).not.toBeInTheDocument();
    expect(trigger).not.toHaveFocus();
  });
});
