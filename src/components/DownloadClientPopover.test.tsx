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
    default_category: "movies",
    default_tags: ["jackett"],
    default_paused: false,
    supports_categories: true,
    supports_tags: true,
    supports_paused: true,
  },
  {
    id: "trans",
    type: "transmission",
    name: "Transmission",
    configured: true,
    reachable: false,
    categories: [],
    default_category: null,
    default_tags: [],
    default_paused: true,
    supports_categories: false,
    supports_tags: false,
    supports_paused: true,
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
});
