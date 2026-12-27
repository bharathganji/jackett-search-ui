import { fireEvent, render, screen, within } from "@testing-library/react";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";

import type { DownloadClientInfo } from "@/lib/api";

import { DownloadRoutingRulesEditor } from "./DownloadRoutingRulesEditor";

const qbClient: DownloadClientInfo = {
  id: "qb-main",
  type: "qbittorrent",
  name: "qBittorrent",
  configured: true,
  reachable: true,
  categories: ["movies", "tv", "music"],
  category_save_paths: { movies: "/data/movies", tv: "/data/tv" },
  available_tags: ["4k"],
  default_save_path: "/data/downloads",
  default_category: null,
  default_tags: [],
  default_paused: false,
  supports_categories: true,
  supports_tags: true,
  supports_paused: true,
  supports_save_path: true,
};

describe("DownloadRoutingRulesEditor", () => {
  it("renders Torznab parent groups and updates category, save path, and paused rules", () => {
    const onSetRoutingRule = vi.fn();
    render(
      <DownloadRoutingRulesEditor
        activeClient={qbClient}
        routingRules={{ "2000": { category: "movies" } }}
        onSetRoutingRule={onSetRoutingRule}
      />
    );

    expect(screen.getByText("Movies")).toBeInTheDocument();
    expect(screen.getByText("TV")).toBeInTheDocument();
    expect(screen.getByText("Custom")).toBeInTheDocument();

    const tvGroup = screen.getByRole("group", { name: /TV\s*5000/i });
    fireEvent.change(within(tvGroup).getByLabelText("Category"), {
      target: { value: "tv" },
    });
    expect(onSetRoutingRule).toHaveBeenCalledWith(5000, { category: "tv" });

    const moviesGroup = screen.getByRole("group", { name: /Movies\s*2000/i });
    fireEvent.change(within(moviesGroup).getByLabelText("Save path"), {
      target: { value: "/data/movies-4k" },
    });
    expect(onSetRoutingRule).toHaveBeenCalledWith(2000, {
      category: "movies",
      savePath: "/data/movies-4k",
    });

    fireEvent.click(screen.getByLabelText("Clear Movies routing rule"));
    expect(onSetRoutingRule).toHaveBeenCalledWith(2000, null);
  });

  it("hides category selects when client does not support categories", () => {
    render(
      <DownloadRoutingRulesEditor
        activeClient={{ ...qbClient, supports_categories: false }}
        routingRules={{}}
        onSetRoutingRule={vi.fn()}
      />
    );

    const moviesGroup = screen.getByRole("group", { name: /Movies\s*2000/i });
    expect(
      within(moviesGroup).queryByLabelText("Category")
    ).not.toBeInTheDocument();
    expect(within(moviesGroup).getByLabelText("Save path")).toBeInTheDocument();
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
      <DownloadRoutingRulesEditor
        activeClient={minimalClient}
        routingRules={{}}
        onSetRoutingRule={vi.fn()}
      />
    );

    const region = screen.getByRole("region", {
      name: "Torznab category routing rules",
    });
    expect(region).toHaveAttribute("tabindex", "0");

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toEqual([]);
  });
});
