import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { DownloadClientInfo } from "@/lib/api";
import type { JackettSearchResult } from "@/types/search";

import {
  BatchRoutingPreviewControl,
  SingleSendDestinationControl,
} from "./SendDestinationOverride";

const qbClient: DownloadClientInfo = {
  id: "qb-main",
  type: "qbittorrent",
  name: "qBittorrent",
  configured: true,
  reachable: true,
  categories: ["movies", "tv", "music"],
  category_save_paths: {
    movies: "/data/movies",
    tv: "/data/tv",
    music: "/data/music",
  },
  available_tags: ["jackett", "4k"],
  default_save_path: "/data/downloads",
  default_category: null,
  default_tags: [],
  default_paused: false,
  supports_categories: true,
  supports_tags: true,
  supports_paused: true,
  supports_save_path: true,
};

const basePrefs = {
  category: "",
  tags: null,
  paused: null,
  savePath: "",
};

function makeResult(title: string, categories: number[]): JackettSearchResult {
  return {
    Title: title,
    IndexerId: "test",
    Category: categories,
    Link: "",
    MagnetUri: `magnet:?xt=urn:btih:${title}`,
    InfoHash: null,
    Year: null,
    Details: "",
    Size: 1024,
    Seeders: 10,
    Leechers: 12,
  };
}

describe("SendDestinationOverride", () => {
  it("opens single-send override popover and emits one-time override changes", () => {
    const onOverrideChange = vi.fn();
    render(
      <SingleSendDestinationControl
        result={makeResult("Dune", [2045])}
        activeClient={qbClient}
        prefs={basePrefs}
        routingRules={{ "2000": { category: "movies" } }}
        override={undefined}
        onOverrideChange={onOverrideChange}
      />
    );

    const trigger = screen.getByRole("button", { name: /movies/i });
    fireEvent.click(trigger);

    expect(screen.getByText("Send Destination Override")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Category"), {
      target: { value: "tv" },
    });
    expect(onOverrideChange).toHaveBeenCalledWith({ category: "tv" });
  });

  it("opens BatchRoutingPreviewControl showing Single batch request badge and group overrides", () => {
    const onBatchOverrideChange = vi.fn();
    const results = [
      makeResult("Movie 1", [2045]),
      makeResult("Show 1", [5070]),
      makeResult("Album 1", [3040]),
    ];

    render(
      <BatchRoutingPreviewControl
        results={results}
        activeClient={qbClient}
        prefs={basePrefs}
        routingRules={{
          "2000": { category: "movies" },
          "5000": { category: "tv" },
          "3000": { category: "music" },
        }}
        batchOverride={undefined}
        onBatchOverrideChange={onBatchOverrideChange}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Movies/i }));

    expect(screen.getByText("Batch Routing Preview")).toBeInTheDocument();
    expect(screen.getByText("Single batch request")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Start all paused for this send"));
    expect(onBatchOverrideChange).toHaveBeenCalledWith({ paused: true });
  });

  it("uses viewport-aware auto placement for BatchRoutingPreviewControl popover", () => {
    const results = [makeResult("Movie 1", [2045])];
    render(
      <BatchRoutingPreviewControl
        results={results}
        activeClient={qbClient}
        prefs={basePrefs}
        routingRules={{ "2000": { category: "movies" } }}
        batchOverride={undefined}
        onBatchOverrideChange={vi.fn()}
      />
    );

    const trigger = screen.getByRole("button", { name: /Movies/i });
    vi.spyOn(trigger, "getBoundingClientRect").mockReturnValue({
      top: 40,
      bottom: 72,
      left: 100,
      right: 260,
      width: 160,
      height: 32,
      x: 100,
      y: 40,
      toJSON: () => ({}),
    });

    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("data-placement", "bottom");
  });

  it("gives send override checkbox rows min-h-6 (24px) targets and emits override toggles", () => {
    const onOverrideChange = vi.fn();
    render(
      <SingleSendDestinationControl
        result={makeResult("Dune", [2045])}
        activeClient={qbClient}
        prefs={basePrefs}
        routingRules={{ "2000": { category: "movies" } }}
        override={undefined}
        onOverrideChange={onOverrideChange}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /movies/i }));

    const pausedCheckbox = screen.getByLabelText("Start paused for this send");
    const seqCheckbox = screen.getByLabelText("Sequential download");
    const firstLastCheckbox = screen.getByLabelText(
      "First & last piece priority"
    );

    expect(pausedCheckbox.closest("label")).toHaveClass("min-h-6");
    expect(seqCheckbox.closest("label")).toHaveClass("min-h-6");
    expect(firstLastCheckbox.closest("label")).toHaveClass("min-h-6");

    fireEvent.click(seqCheckbox);
    expect(onOverrideChange).toHaveBeenCalledWith({
      sequentialDownload: true,
    });

    fireEvent.click(firstLastCheckbox);
    expect(onOverrideChange).toHaveBeenCalledWith({
      firstLastPiecePrio: true,
    });
  });
});
