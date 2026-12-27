import { fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";

import type { DownloadClientInfo } from "@/lib/api";
import type { JackettSearchResult } from "@/types/search";

import { BatchRoutingPreviewControl } from "./BatchRoutingPreviewControl";

const qbClient: DownloadClientInfo = {
  id: "qb-main",
  type: "qbittorrent",
  name: "qBittorrent",
  configured: true,
  reachable: true,
  categories: ["movies", "tv"],
  category_save_paths: { movies: "/data/movies", tv: "/data/tv" },
  available_tags: [],
  default_save_path: "/data/downloads",
  default_category: null,
  default_tags: [],
  default_paused: false,
  supports_categories: true,
  supports_tags: true,
  supports_paused: true,
  supports_save_path: true,
};

const result: JackettSearchResult = {
  Title: "Movie 1",
  IndexerId: "test",
  Category: [2045],
  Link: "",
  MagnetUri: "magnet:?xt=urn:btih:movie1",
  InfoHash: null,
  Year: null,
  Details: "",
  Size: 1024,
  Seeders: 10,
  Leechers: 2,
};

describe("BatchRoutingPreviewControl", () => {
  it("opens preview popover with auto placement and emits group overrides", () => {
    const onChange = vi.fn();
    render(
      <BatchRoutingPreviewControl
        results={[result]}
        activeClient={qbClient}
        prefs={{ category: "", tags: null, paused: null, savePath: "" }}
        routingRules={{ "2000": { category: "movies" } }}
        batchOverride={undefined}
        onBatchOverrideChange={onChange}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Movies/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    const moviesGroup = screen.getByRole("group", { name: /Movies/i });
    fireEvent.change(within(moviesGroup).getByLabelText("Category"), {
      target: { value: "tv" },
    });
    expect(onChange).toHaveBeenCalledWith({
      groupOverrides: { "2000": { category: "tv" } },
    });
  });

  it("renders a keyboard-focusable ScrollableRegion with zero axe violations for minimal-capability clients", async () => {
    const minimalClient: DownloadClientInfo = {
      ...qbClient,
      categories: [],
      supports_categories: false,
      supports_save_path: false,
      supports_paused: false,
      supports_tags: false,
    };

    const { container } = render(
      <BatchRoutingPreviewControl
        results={[result]}
        activeClient={minimalClient}
        prefs={{ category: "", tags: null, paused: null, savePath: "" }}
        routingRules={{}}
        batchOverride={undefined}
        onBatchOverrideChange={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Movies/i }));
    const region = screen.getByRole("region", {
      name: "Batch routing groups",
    });
    expect(region).toHaveAttribute("tabindex", "0");

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toEqual([]);
  });
});
