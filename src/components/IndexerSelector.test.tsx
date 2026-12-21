import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { Indexer, IndexerSelectionState } from "@/types/indexer";

import { IndexerSelector } from "./IndexerSelector";

const sampleIndexers: Indexer[] = [
  { id: "1337x", site_link: "https://1337x.to", categories: ["Movies", "TV"] },
  { id: "yts", site_link: "https://yts.mx", categories: ["Movies"] },
];

describe("IndexerSelector", () => {
  it("resets searchMode to 'all' when clicking None so Selected (0) is never left active", async () => {
    const user = userEvent.setup();
    const onSelectionChange = vi.fn();
    const selectionState: IndexerSelectionState = {
      searchMode: "selected",
      selectedIndexers: ["1337x"],
    };

    render(
      <IndexerSelector
        indexers={sampleIndexers}
        loading={false}
        error={null}
        selectionState={selectionState}
        onSelectionChange={onSelectionChange}
        onRefetch={vi.fn()}
      />
    );

    await user.click(
      screen.getByRole("button", { name: /expand indexer selection/i })
    );
    await user.click(await screen.findByRole("button", { name: /^none$/i }));

    expect(onSelectionChange).toHaveBeenCalledWith({
      searchMode: "all",
      selectedIndexers: [],
    });
  });

  it("calls onRefetch(true) when clicking Refresh and keeps loaded indexers visible on refresh error", async () => {
    const user = userEvent.setup();
    const onRefetch = vi.fn();

    render(
      <IndexerSelector
        indexers={sampleIndexers}
        loading={false}
        error="Temporary Jackett timeout"
        selectionState={{ searchMode: "all", selectedIndexers: [] }}
        onSelectionChange={vi.fn()}
        onRefetch={onRefetch}
      />
    );

    // Indexer count and inline error banner both remain visible
    expect(screen.getByText(/Indexers \(2\)/i)).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Temporary Jackett timeout"
    );

    await user.click(screen.getByRole("button", { name: /refresh indexers/i }));
    expect(onRefetch).toHaveBeenCalledWith(true);
  });

  it("lazily mounts panel on first expand, omits dangling aria-controls before mount, and marks re-collapsed panel inert", async () => {
    const user = userEvent.setup();

    render(
      <IndexerSelector
        indexers={sampleIndexers}
        loading={false}
        error={null}
        selectionState={{ searchMode: "all", selectedIndexers: [] }}
        onSelectionChange={vi.fn()}
        onRefetch={vi.fn()}
      />
    );

    const toggleButton = screen.getByRole("button", {
      name: /expand indexer selection/i,
    });
    expect(toggleButton).toHaveAttribute("aria-expanded", "false");
    expect(toggleButton).not.toHaveAttribute("aria-controls");

    await user.click(toggleButton);

    expect(toggleButton).toHaveAttribute("aria-expanded", "true");
    const panelId = toggleButton.getAttribute("aria-controls");
    expect(panelId).toBeTruthy();

    const panel = document.getElementById(panelId!);
    expect(panel).not.toBeNull();
    expect(panel).not.toHaveAttribute("inert");
    expect(panel).toHaveAttribute("aria-hidden", "false");
    expect(panel).toHaveClass("visible");

    // Re-collapsing keeps the loaded panel mounted but marks it inert & hidden
    await user.click(toggleButton);
    expect(toggleButton).toHaveAttribute("aria-expanded", "false");
    expect(panel).toHaveAttribute("inert");
    expect(panel).toHaveAttribute("aria-hidden", "true");
    expect(panel).toHaveClass("invisible");
  });

  it("renders sibling native checkboxes and external website links without nested interactive controls", async () => {
    const user = userEvent.setup();
    const onSelectionChange = vi.fn();

    render(
      <IndexerSelector
        indexers={sampleIndexers}
        loading={false}
        error={null}
        selectionState={{ searchMode: "all", selectedIndexers: [] }}
        onSelectionChange={onSelectionChange}
        onRefetch={vi.fn()}
      />
    );

    await user.click(
      screen.getByRole("button", { name: /expand indexer selection/i })
    );

    // Filter input has an associated label
    expect(
      await screen.findByLabelText(/filter indexers/i)
    ).toBeInTheDocument();

    // Native checkbox and sibling external link
    const checkbox = screen.getByRole("checkbox", { name: "1337x" });
    const link = screen.getByRole("link", { name: /visit 1337x website/i });

    expect(checkbox.tagName).toBe("INPUT");
    expect(checkbox).toHaveAttribute("type", "checkbox");
    expect(checkbox.contains(link)).toBe(false);
    expect(link.contains(checkbox)).toBe(false);
    expect(checkbox.closest("label")?.contains(link)).toBe(false);

    // Toggle checkbox with Space key
    checkbox.focus();
    await user.keyboard(" ");
    expect(onSelectionChange).toHaveBeenCalledWith({
      searchMode: "all",
      selectedIndexers: ["1337x"],
    });
  });

  it("exposes aria-pressed on search mode buttons, programmatic group roles, and restores focus on filter clear", async () => {
    const user = userEvent.setup();

    render(
      <IndexerSelector
        indexers={sampleIndexers}
        loading={false}
        error={null}
        selectionState={{ searchMode: "all", selectedIndexers: ["1337x"] }}
        onSelectionChange={vi.fn()}
        onRefetch={vi.fn()}
      />
    );

    expect(
      screen.getByRole("group", { name: /indexer search scope/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /all indexers/i })
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("button", { name: /selected \(1\)/i })
    ).toHaveAttribute("aria-pressed", "false");

    await user.click(
      screen.getByRole("button", { name: /expand indexer selection/i })
    );

    expect(
      await screen.findByRole("group", {
        name: /filter websites by category:/i,
      })
    ).toBeInTheDocument();

    const filterInput = screen.getByLabelText(/filter indexers/i);
    await user.type(filterInput, "1337");
    await user.click(
      screen.getByRole("button", { name: /clear indexer filter/i })
    );
    expect(filterInput).toHaveValue("");
    expect(document.activeElement).toBe(filterInput);
  });

  it("displays indexer name, type badge, and live circuit-breaker health badges", async () => {
    const user = userEvent.setup();
    const richIndexers: Indexer[] = [
      {
        id: "1337x",
        name: "1337x Torrents",
        type: "public",
        site_link: "https://1337x.to",
        circuit_state: "closed",
        consecutive_failures: 0,
      },
      {
        id: "private-hd",
        name: "Private HD",
        type: "private",
        site_link: "https://private.example",
        circuit_state: "open",
        cooldown_remaining_s: 42,
        last_error: "Cloudflare 403 challenge",
        consecutive_failures: 3,
      },
      {
        id: "probe-idx",
        name: "Probing Tracker",
        type: "semi-private",
        site_link: "https://probe.example",
        circuit_state: "half_open",
      },
    ];

    render(
      <IndexerSelector
        indexers={richIndexers}
        loading={false}
        error={null}
        selectionState={{ searchMode: "all", selectedIndexers: [] }}
        onSelectionChange={vi.fn()}
        onRefetch={vi.fn()}
      />
    );

    await user.click(
      screen.getByRole("button", { name: /expand indexer selection/i })
    );

    expect(await screen.findByText("1337x Torrents")).toBeInTheDocument();
    expect(screen.getByText("Private HD")).toBeInTheDocument();
    expect(screen.getByText("private")).toBeInTheDocument();
    expect(screen.getByText("Healthy")).toBeInTheDocument();

    const cooldownBadge = screen.getByText("Cooldown 42s");
    expect(cooldownBadge).toBeInTheDocument();
    expect(cooldownBadge).toHaveAttribute("title", "Cloudflare 403 challenge");
    expect(screen.getByText("Probing")).toBeInTheDocument();
  });

  it("anchors sr-only indexer checkboxes inside relative labels and overflow containers to prevent document height bloat and scroll jumps", async () => {
    const user = userEvent.setup();
    const onSelectionChange = vi.fn();

    render(
      <IndexerSelector
        indexers={sampleIndexers}
        loading={false}
        error={null}
        selectionState={{ searchMode: "all", selectedIndexers: [] }}
        onSelectionChange={onSelectionChange}
        onRefetch={vi.fn()}
      />
    );

    const toggleButton = screen.getByRole("button", {
      name: /expand indexer selection/i,
    });
    await user.click(toggleButton);

    const panelId = toggleButton.getAttribute("aria-controls");
    expect(panelId).toBeTruthy();
    const panel = document.getElementById(panelId!);
    expect(panel).toHaveClass("relative", "overflow-hidden");

    const checkboxes = await screen.findAllByRole("checkbox");
    expect(checkboxes).toHaveLength(sampleIndexers.length);

    for (const checkbox of checkboxes) {
      expect(checkbox).toHaveClass("sr-only");
      const label = checkbox.closest("label");
      expect(label).not.toBeNull();
      expect(label).toHaveClass("relative");
    }

    const scrollContainer = checkboxes[0]!.closest(".overflow-y-auto");
    expect(scrollContainer).not.toBeNull();
    expect(scrollContainer).toHaveClass("relative");

    // Clicking the label toggles selection cleanly
    await user.click(checkboxes[1]!.closest("label")!);
    expect(onSelectionChange).toHaveBeenCalledWith({
      searchMode: "all",
      selectedIndexers: ["yts"],
    });
  });

  it("filters by Jackett tags, displays language badge & description tooltip, and runs inline live Test button", async () => {
    const user = userEvent.setup();
    const onIndexerTested = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          indexer_id: "nyaa",
          status: "ok",
          latency_ms: 88,
          error: null,
          tested_at: "2026-04-01T12:00:00Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const taggedIndexers: Indexer[] = [
      {
        id: "nyaa",
        name: "Nyaa.si",
        type: "public",
        site_link: "https://nyaa.si",
        language: "ja-JP",
        description: "Anime torrent community",
        tags: ["anime", "public"],
        categories: ["TV"],
      },
      {
        id: "yts",
        name: "YTS",
        type: "public",
        site_link: "https://yts.mx",
        language: "en-US",
        tags: ["movies"],
        categories: ["Movies"],
      },
    ];

    render(
      <IndexerSelector
        indexers={taggedIndexers}
        loading={false}
        error={null}
        selectionState={{ searchMode: "all", selectedIndexers: [] }}
        onSelectionChange={vi.fn()}
        onRefetch={vi.fn()}
        onIndexerTested={onIndexerTested}
      />
    );

    await user.click(
      screen.getByRole("button", { name: /expand indexer selection/i })
    );

    expect(await screen.findByText("ja-JP")).toBeInTheDocument();
    expect(screen.getByText("Nyaa.si")).toHaveAttribute(
      "title",
      "Nyaa.si — Anime torrent community"
    );

    // Filter by Jackett tag pill
    await user.click(screen.getByRole("button", { name: /^anime\s*\(1\)$/i }));
    expect(screen.getByText("Nyaa.si")).toBeInTheDocument();
    expect(screen.queryByText("YTS")).not.toBeInTheDocument();

    // Run inline Test button
    await user.click(screen.getByRole("button", { name: /Test Nyaa\.si/i }));
    expect(await screen.findByText(/Passed · 88 ms/i)).toBeInTheDocument();
    expect(onIndexerTested).toHaveBeenCalledWith(
      expect.objectContaining({
        indexer_id: "nyaa",
        status: "ok",
        latency_ms: 88,
      })
    );
    vi.restoreAllMocks();
  });
});
