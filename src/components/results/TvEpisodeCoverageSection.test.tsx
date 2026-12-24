import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { DownloadTorrentItem } from "@/lib/api";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { resolveQualityProfile } from "@/lib/qualityProfiles";
import * as tvEpisodeCoverageModule from "@/lib/tvEpisodeCoverage";
import type { JackettSearchResult } from "@/types/search";

import { TvEpisodeCoverageSection } from "./TvEpisodeCoverageSection";

function makeTvResult(title: string, infoHash: string): JackettSearchResult {
  return {
    Title: title,
    IndexerId: "tracker-tv",
    Size: 1_500_000_000,
    Seeders: 40,
    Leechers: 2,
    Year: 2024,
    CategoryDesc: "TV",
    InfoHash: infoHash,
    Link: `https://example.com/${infoHash}.torrent`,
    Details: `https://example.com/details/${infoHash}`,
  };
}

function makeQueueTorrent(
  overrides: Partial<DownloadTorrentItem> & { name: string; info_hash: string }
): DownloadTorrentItem {
  return {
    size: 1_500_000_000,
    progress: 0.5,
    state: "downloading",
    raw_state: "downloading",
    download_speed: 1_000_000,
    upload_speed: 50_000,
    eta: 120,
    ratio: 0.2,
    category: "tv",
    tags: [],
    save_path: "/downloads/tv",
    added_on: 1700000000,
    ...overrides,
  };
}

describe("TvEpisodeCoverageSection", () => {
  const profile = resolveQualityProfile("balanced_1080p");

  it("renders null when results contain no parseable TV season/episode releases", () => {
    const { container } = render(
      <TvEpisodeCoverageSection
        results={[makeTvResult("Ubuntu 24.04 LTS ISO", "iso-1")]}
        activeQualityProfile={profile}
        facets={DEFAULT_FACET_FILTERS}
        onFacetsChange={vi.fn()}
      />
    );

    expect(container.firstChild).toBeNull();
  });

  it("skips buildTvSeasonCoverage on telemetry-only queue poll ticks and recomputes when queue membership changes", () => {
    const results = [
      makeTvResult("Severance.S01E01.1080p.WEB-DL-NTb", "h1"),
      makeTvResult("Severance.S01E02.1080p.WEB-DL-NTb", "h2"),
    ];
    const onFacetsChange = vi.fn();
    const buildSpy = vi.spyOn(tvEpisodeCoverageModule, "buildTvSeasonCoverage");

    const initialQueue = [
      makeQueueTorrent({
        name: "Severance.S01E01.1080p.WEB-DL-NTb",
        info_hash: "q1",
        progress: 0.25,
        download_speed: 500_000,
        upload_speed: 10_000,
        eta: 300,
        ratio: 0.1,
      }),
    ];

    const { rerender } = render(
      <TvEpisodeCoverageSection
        results={results}
        activeQualityProfile={profile}
        liveQueueTorrents={initialQueue}
        facets={DEFAULT_FACET_FILTERS}
        onFacetsChange={onFacetsChange}
      />
    );

    expect(screen.getByText("Season Coverage")).toBeInTheDocument();
    expect(buildSpy).toHaveBeenCalledTimes(1);

    // Telemetry-only poll update (same info_hash & name, different progress/speed/eta/ratio)
    const telemetryUpdatedQueue = [
      makeQueueTorrent({
        name: "Severance.S01E01.1080p.WEB-DL-NTb",
        info_hash: "q1",
        progress: 0.85,
        download_speed: 2_500_000,
        upload_speed: 90_000,
        eta: 25,
        ratio: 0.6,
      }),
    ];

    rerender(
      <TvEpisodeCoverageSection
        results={results}
        activeQualityProfile={profile}
        liveQueueTorrents={telemetryUpdatedQueue}
        facets={DEFAULT_FACET_FILTERS}
        onFacetsChange={onFacetsChange}
      />
    );

    expect(buildSpy).toHaveBeenCalledTimes(1);

    // Queue membership change (new torrent added) triggers recomputation
    const addedQueue = [
      ...telemetryUpdatedQueue,
      makeQueueTorrent({
        name: "Severance.S01E02.1080p.WEB-DL-NTb",
        info_hash: "q2",
      }),
    ];

    rerender(
      <TvEpisodeCoverageSection
        results={results}
        activeQualityProfile={profile}
        liveQueueTorrents={addedQueue}
        facets={DEFAULT_FACET_FILTERS}
        onFacetsChange={onFacetsChange}
      />
    );

    expect(buildSpy).toHaveBeenCalledTimes(2);

    // Queue item renamed triggers recomputation
    const renamedQueue = [
      telemetryUpdatedQueue[0]!,
      makeQueueTorrent({
        name: "Severance.S01E03.1080p.WEB-DL-NTb",
        info_hash: "q2",
      }),
    ];

    rerender(
      <TvEpisodeCoverageSection
        results={results}
        activeQualityProfile={profile}
        liveQueueTorrents={renamedQueue}
        facets={DEFAULT_FACET_FILTERS}
        onFacetsChange={onFacetsChange}
      />
    );

    expect(buildSpy).toHaveBeenCalledTimes(3);
    buildSpy.mockRestore();
  });

  it("skips buildTvSeasonCoverage while isStreaming is true and computes once streaming finishes", () => {
    const results = [
      makeTvResult("Severance.S01E01.1080p.WEB-DL-NTb", "h1"),
      makeTvResult("Severance.S01E02.1080p.WEB-DL-NTb", "h2"),
    ];
    const onFacetsChange = vi.fn();
    const buildSpy = vi.spyOn(tvEpisodeCoverageModule, "buildTvSeasonCoverage");

    const { rerender } = render(
      <TvEpisodeCoverageSection
        results={results}
        activeQualityProfile={profile}
        facets={DEFAULT_FACET_FILTERS}
        onFacetsChange={onFacetsChange}
        isStreaming={true}
      />
    );

    expect(buildSpy).not.toHaveBeenCalled();

    rerender(
      <TvEpisodeCoverageSection
        results={[
          ...results,
          makeTvResult("Severance.S01E03.1080p.WEB-DL-NTb", "h3"),
        ]}
        activeQualityProfile={profile}
        facets={DEFAULT_FACET_FILTERS}
        onFacetsChange={onFacetsChange}
        isStreaming={true}
      />
    );

    expect(buildSpy).not.toHaveBeenCalled();

    rerender(
      <TvEpisodeCoverageSection
        results={[
          ...results,
          makeTvResult("Severance.S01E03.1080p.WEB-DL-NTb", "h3"),
        ]}
        activeQualityProfile={profile}
        facets={DEFAULT_FACET_FILTERS}
        onFacetsChange={onFacetsChange}
        isStreaming={false}
      />
    );

    expect(buildSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Season Coverage")).toBeInTheDocument();
    buildSpy.mockRestore();
  });

  it("skips buildTvSeasonCoverage recomputation while collapsed and recomputes when re-expanded", async () => {
    const results = [
      makeTvResult("Severance.S01E01.1080p.WEB-DL-NTb", "h1"),
      makeTvResult("Severance.S01E02.1080p.WEB-DL-NTb", "h2"),
    ];
    const onFacetsChange = vi.fn();
    const buildSpy = vi.spyOn(tvEpisodeCoverageModule, "buildTvSeasonCoverage");

    const { rerender } = render(
      <TvEpisodeCoverageSection
        results={results}
        activeQualityProfile={profile}
        facets={DEFAULT_FACET_FILTERS}
        onFacetsChange={onFacetsChange}
      />
    );

    expect(buildSpy).toHaveBeenCalledTimes(1);

    // Collapse the coverage matrix
    const toggleBtn = screen.getByRole("button", { name: /Season Coverage/i });
    toggleBtn.click();

    // Update results while collapsed — buildTvSeasonCoverage should not re-run
    const expandedResults = [
      ...results,
      makeTvResult("Severance.S01E03.1080p.WEB-DL-NTb", "h3"),
    ];
    rerender(
      <TvEpisodeCoverageSection
        results={expandedResults}
        activeQualityProfile={profile}
        facets={DEFAULT_FACET_FILTERS}
        onFacetsChange={onFacetsChange}
      />
    );

    expect(buildSpy).toHaveBeenCalledTimes(1);

    // Re-expand — buildTvSeasonCoverage should recompute with the updated results
    screen.getByRole("button", { name: /Season Coverage/i }).click();
    rerender(
      <TvEpisodeCoverageSection
        results={expandedResults}
        activeQualityProfile={profile}
        facets={DEFAULT_FACET_FILTERS}
        onFacetsChange={onFacetsChange}
      />
    );

    expect(buildSpy).toHaveBeenCalledTimes(2);
    buildSpy.mockRestore();
  });
});
