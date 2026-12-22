import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { DownloadClientInfo } from "@/lib/api";

import { DownloadClientPopover } from "./DownloadClientPopover";

const clients: DownloadClientInfo[] = [
  {
    id: "qbit",
    type: "qbittorrent",
    name: "qBittorrent",
    configured: true,
    reachable: true,
    categories: ["movies", "tv"],
    category_save_paths: { movies: "/downloads/movies", tv: "/downloads/tv" },
    available_tags: ["jackett", "4k"],
    default_category: "movies",
    default_tags: ["jackett"],
    default_save_path: "/downloads",
    default_paused: false,
    supports_categories: true,
    supports_tags: true,
    supports_paused: true,
    supports_save_path: true,
  },
  {
    id: "trans",
    type: "transmission",
    name: "Transmission",
    configured: true,
    reachable: false,
    categories: [],
    category_save_paths: {},
    available_tags: [],
    default_category: null,
    default_tags: [],
    default_save_path: null,
    default_paused: true,
    supports_categories: false,
    supports_tags: false,
    supports_paused: true,
    supports_save_path: true,
  },
];

describe("DownloadClientPopover", () => {
  it("satisfies Label-in-Name, omits dangling aria-controls when closed, updates client/category/paused, and returns focus on Escape", async () => {
    const user = userEvent.setup();
    const onSelectClient = vi.fn();
    const onCategoryChange = vi.fn();
    const onPausedChange = vi.fn();

    render(
      <DownloadClientPopover
        clients={clients}
        activeClient={clients[0]!}
        selectedClientId="qbit"
        onSelectClient={onSelectClient}
        category="movies"
        onCategoryChange={onCategoryChange}
        paused={false}
        onPausedChange={onPausedChange}
      />
    );

    const trigger = screen.getByRole("button", { name: /qBittorrent/i });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).not.toHaveAttribute("aria-controls");

    await user.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(trigger).toHaveAttribute("aria-controls");
    expect(
      screen.getByRole("dialog", { name: /download client configuration/i })
    ).toBeInTheDocument();
    expect(screen.getByText("Ready")).toBeInTheDocument();

    // Switch client via Target Client select
    await user.selectOptions(screen.getByLabelText(/target client/i), "trans");
    expect(onSelectClient).toHaveBeenCalledWith("trans");

    // Select category via Category select
    await user.selectOptions(screen.getByLabelText(/category/i), "tv");
    expect(onCategoryChange).toHaveBeenCalledWith("tv");

    // Toggle paused checkbox
    await user.click(screen.getByRole("checkbox", { name: /start paused/i }));
    expect(onPausedChange).toHaveBeenCalledWith(true);

    // Escape closes popover and restores focus to trigger
    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("dialog", { name: /download client configuration/i })
    ).not.toBeInTheDocument();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).not.toHaveAttribute("aria-controls");
    expect(document.activeElement).toBe(trigger);
  });

  it("renders category save path caption, TagChipsInput, save path input, and refresh action", async () => {
    const user = userEvent.setup();
    const onTagsChange = vi.fn();
    const onSavePathChange = vi.fn();
    const onRefresh = vi.fn().mockResolvedValue(undefined);

    render(
      <DownloadClientPopover
        clients={clients}
        activeClient={clients[0]!}
        selectedClientId="qbit"
        onSelectClient={vi.fn()}
        category="movies"
        onCategoryChange={vi.fn()}
        tags={["jackett"]}
        onTagsChange={onTagsChange}
        savePath="/custom/path"
        onSavePathChange={onSavePathChange}
        paused={false}
        onPausedChange={vi.fn()}
        onRefresh={onRefresh}
      />
    );

    await user.click(screen.getByRole("button", { name: /qBittorrent/i }));

    expect(screen.getByText("/downloads/movies")).toBeInTheDocument();
    expect(screen.getByLabelText(/save path/i)).toHaveValue("/custom/path");

    await user.click(
      screen.getByRole("button", { name: /refresh download clients/i })
    );
    expect(onRefresh).toHaveBeenCalledTimes(1);

    // Add a tag via TagChipsInput input + Enter
    const tagInput = screen.getByLabelText(/^tags$/i);
    await user.type(tagInput, "4k{Enter}");
    expect(onTagsChange).toHaveBeenCalledWith(["jackett", "4k"]);
  });

  it("renders visual-only error banner with Retry button without duplicating role=alert and handles failed onRefresh returning false", async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn().mockResolvedValue(false);

    render(
      <DownloadClientPopover
        clients={clients}
        activeClient={clients[0]!}
        selectedClientId="qbit"
        onSelectClient={vi.fn()}
        category="movies"
        onCategoryChange={vi.fn()}
        paused={false}
        onPausedChange={vi.fn()}
        error="Backend temporarily unavailable (502)"
        onRefresh={onRefresh}
      />
    );

    await user.click(screen.getByRole("button", { name: /qBittorrent/i }));

    expect(
      screen.getByText(/Backend temporarily unavailable \(502\)/i)
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Retry$/i }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it("renders non-color StatusIndicator and switches to Routing Rules tab", async () => {
    const user = userEvent.setup();
    const setRoutingRule = vi.fn();
    const qbitClient = {
      id: "qbit",
      name: "qBittorrent",
      type: "qbittorrent" as const,
      configured: true,
      reachable: true,
      supports_categories: true,
      supports_paused: true,
      supports_tags: true,
      supports_save_path: true,
      categories: ["movies", "tv"],
      category_save_paths: {},
      available_tags: [],
      default_category: "",
      default_paused: false,
      default_tags: [],
      default_save_path: "",
    };

    render(
      <DownloadClientPopover
        clients={[qbitClient]}
        selectedClientId="qbit"
        activeClient={qbitClient}
        category="default"
        paused={false}
        tags={[]}
        savePath=""
        error={null}
        routingRules={{
          "2000": { category: "movies", savePath: "/data/movies" },
        }}
        onSelectClient={vi.fn()}
        onCategoryChange={vi.fn()}
        onPausedChange={vi.fn()}
        onTagsChange={vi.fn()}
        onSavePathChange={vi.fn()}
        onSetRoutingRule={setRoutingRule}
        onClearAllRoutingRules={vi.fn()}
        onRefresh={vi.fn()}
      />
    );

    const trigger = screen.getByRole("button", { name: /qBittorrent/i });
    expect(trigger).toHaveTextContent(/Connected/i);

    await user.click(trigger);
    const defaultsTab = screen.getByRole("tab", { name: /Defaults/i });
    const routingTab = screen.getByRole("tab", { name: /Routing Rules/i });
    const defaultsPanel = screen.getByRole("tabpanel");
    expect(defaultsTab).toHaveAttribute("tabindex", "0");
    expect(routingTab).toHaveAttribute("tabindex", "-1");
    expect(defaultsTab.getAttribute("aria-controls")).toBe(defaultsPanel.id);
    expect(defaultsPanel.getAttribute("aria-labelledby")).toBe(defaultsTab.id);

    defaultsTab.focus();
    await user.keyboard("{ArrowRight}");
    expect(routingTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(routingTab);
    expect(screen.getByText("Movies")).toBeInTheDocument();
    expect(screen.getByText("2000")).toBeInTheDocument();

    await user.keyboard("{ArrowLeft}");
    expect(defaultsTab).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(defaultsTab);
  });
});
