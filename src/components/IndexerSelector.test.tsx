import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import * as indexerApi from "@/lib/indexerApi";
import { LiveAnnouncerContext } from "@/lib/liveAnnouncerContext";
import type {
  Indexer,
  IndexerSelectionState,
  IndexerTestResponse,
} from "@/types/indexer";

import { IndexerSelector } from "./IndexerSelector";
import { IndexerSelectorPanel } from "./IndexerSelectorPanel";
import * as indexerUtils from "./indexers/indexerUtils";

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

    // Indexer count and inline error banner both remain visible (announced via LiveAnnouncer, not duplicate role="alert")
    expect(screen.getByText(/Indexers \(2\)/i)).toBeInTheDocument();
    expect(screen.getByText("Temporary Jackett timeout")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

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

  it("filters by tracker type, language, and health with healthOverrides reactivity, updates Select Filtered, and clears filters", async () => {
    const user = userEvent.setup();
    const onSelectionChange = vi.fn();

    const richIndexers: Indexer[] = [
      {
        id: "tl",
        name: "TorrentLeech",
        type: "private",
        language: "en-US",
        site_link: "https://tl.example",
        categories: ["Movies", "TV"],
        circuit_state: "closed",
      },
      {
        id: "nyaa",
        name: "Nyaa",
        type: "public",
        language: "ja-JP",
        site_link: "https://nyaa.example",
        categories: ["TV"],
        circuit_state: "open",
        cooldown_remaining_s: 45,
        last_error: "429",
      },
      {
        id: "fl",
        name: "FileList",
        type: "private",
        language: "en-US",
        site_link: "https://fl.example",
        categories: ["Movies"],
        circuit_state: "closed",
        consecutive_failures: 2,
        last_error: "Timeout",
      },
    ];

    const { rerender } = render(
      <IndexerSelector
        indexers={richIndexers}
        healthOverrides={{}}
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

    const typeSelect = await screen.findByRole("combobox", {
      name: /filter indexers by tracker type/i,
    });
    const langSelect = screen.getByRole("combobox", {
      name: /filter indexers by language/i,
    });
    const healthSelect = screen.getByRole("combobox", {
      name: /filter indexers by health status/i,
    });

    await user.selectOptions(typeSelect, "private");
    await user.selectOptions(langSelect, "en-US");
    await user.selectOptions(healthSelect, "healthy");

    expect(screen.getByText("TorrentLeech")).toBeInTheDocument();
    expect(screen.queryByText("Nyaa")).not.toBeInTheDocument();
    expect(screen.queryByText("FileList")).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /select filtered \(1\)/i })
    );
    expect(onSelectionChange).toHaveBeenCalledWith({
      searchMode: "all",
      selectedIndexers: ["tl"],
    });

    // Live healthOverrides update makes FileList healthy -> now 2 match
    rerender(
      <IndexerSelector
        indexers={richIndexers}
        healthOverrides={{
          fl: {
            circuit_state: "closed",
            cooldown_remaining_s: 0,
            consecutive_failures: 0,
            last_error: null,
          },
        }}
        loading={false}
        error={null}
        selectionState={{ searchMode: "all", selectedIndexers: [] }}
        onSelectionChange={onSelectionChange}
        onRefetch={vi.fn()}
      />
    );

    expect(screen.getByText("FileList")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /select filtered \(2\)/i })
    ).toBeInTheDocument();

    // Clear filters restores all 3
    await user.click(screen.getByRole("button", { name: /clear filters/i }));
    expect(screen.getByText("Nyaa")).toBeInTheDocument();
  });

  it("hides type and language filter controls when fewer than 2 distinct values exist", async () => {
    const user = userEvent.setup();
    const uniformIndexers: Indexer[] = [
      {
        id: "a",
        name: "Alpha",
        type: "public",
        language: "en-US",
        site_link: "https://a.example",
      },
      {
        id: "b",
        name: "Beta",
        type: "public",
        language: "en-US",
        site_link: "https://b.example",
      },
    ];

    render(
      <IndexerSelector
        indexers={uniformIndexers}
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

    expect(await screen.findByText("Alpha")).toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", {
        name: /filter indexers by tracker type/i,
      })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("combobox", { name: /filter indexers by language/i })
    ).not.toBeInTheDocument();
  });

  it("runs Test Filtered with bounded concurrency, live progress, duplicate-click prevention, cancellation, and announcements", async () => {
    const user = userEvent.setup();
    const onIndexerTested = vi.fn();
    const batchIndexers: Indexer[] = [
      { id: "i1", name: "Idx 1", site_link: "https://1.example" },
      { id: "i2", name: "Idx 2", site_link: "https://2.example" },
      { id: "i3", name: "Idx 3", site_link: "https://3.example" },
      { id: "i4", name: "Idx 4", site_link: "https://4.example" },
    ];

    const resolvers = new Map<string, (res: IndexerTestResponse) => void>();
    const signals: AbortSignal[] = [];

    const testSpy = vi
      .spyOn(indexerApi, "testIndexer")
      .mockImplementation((id, signal) => {
        if (signal) signals.push(signal);
        return new Promise<IndexerTestResponse>((resolve, reject) => {
          resolvers.set(id, resolve);
          signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        });
      });

    const announcePolite = vi.fn();
    render(
      <LiveAnnouncerContext.Provider
        value={{
          announcePolite,
          announceAssertive: vi.fn(),
          clearPolite: vi.fn(),
        }}
      >
        <IndexerSelector
          indexers={batchIndexers}
          loading={false}
          error={null}
          selectionState={{ searchMode: "all", selectedIndexers: [] }}
          onSelectionChange={vi.fn()}
          onRefetch={vi.fn()}
          onIndexerTested={onIndexerTested}
        />
      </LiveAnnouncerContext.Provider>
    );

    await user.click(
      screen.getByRole("button", { name: /expand indexer selection/i })
    );

    const testFilteredBtn = await screen.findByRole("button", {
      name: /test filtered \(4\)/i,
    });
    await user.click(testFilteredBtn);

    // At most 3 concurrent calls started
    await waitFor(() => expect(testSpy).toHaveBeenCalledTimes(3));

    // Queued 4th indexer card Test button must be aria-disabled to prevent duplicates while staying focusable
    const card4TestBtn = screen.getByRole("button", { name: /test idx 4/i });
    expect(card4TestBtn).toHaveAttribute("aria-disabled", "true");
    expect(testFilteredBtn).toHaveAttribute("aria-disabled", "true");
    expect(testFilteredBtn).toHaveAttribute("aria-busy", "true");

    // Cancel button must NOT be inside a role="status" live region
    const cancelBtn = screen.getByRole("button", { name: /^cancel$/i });
    expect(cancelBtn.closest('[role="status"]')).toBeNull();
    expect(cancelBtn.closest("[aria-live]")).toBeNull();

    // Complete first indexer as ok
    resolvers.get("i1")?.({
      id: "i1",
      status: "ok",
      latency_ms: 150,
      error: null,
      circuit_state: "closed",
      cooldown_remaining_s: 0,
      consecutive_failures: 0,
    });

    await waitFor(() =>
      expect(screen.getByText(/Passed · 150 ms/i)).toBeInTheDocument()
    );
    expect(onIndexerTested).toHaveBeenCalledWith(
      expect.objectContaining({ id: "i1", status: "ok" })
    );

    // Cancel remaining probes and verify focus restores to Test Filtered
    await user.click(cancelBtn);

    await waitFor(() =>
      expect(
        screen.getByText(/Cancelled \(1 of 4 tested\) · 1 passed · 0 failed/i)
      ).toBeInTheDocument()
    );
    await waitFor(() => expect(document.activeElement).toBe(testFilteredBtn));
    expect(signals.every((s) => s.aborted)).toBe(true);
    // Completed result is preserved
    expect(screen.getByText(/Passed · 150 ms/i)).toBeInTheDocument();

    vi.restoreAllMocks();
  });

  it("restores focus to filter input on Clear filters and opens StatusDisclosurePopover for failed IndexerCard errors", async () => {
    const user = userEvent.setup();
    const fullErrorMessage =
      "Cloudflare 403 challenge blocked automated probe from tracker gateway";
    vi.spyOn(indexerApi, "testIndexer").mockResolvedValueOnce({
      id: "1337x",
      status: "error",
      latency_ms: 120,
      error: fullErrorMessage,
      circuit_state: "open",
      cooldown_remaining_s: 30,
      consecutive_failures: 1,
    });

    render(
      <IndexerSelectorPanel
        indexers={sampleIndexers}
        selectionState={{ searchMode: "all", selectedIndexers: [] }}
        onSelectionChange={vi.fn()}
        profiles={[]}
        onApplyProfile={vi.fn()}
      />
    );

    // Filter then activate Clear filters -> focus moves to filter input
    const filterInput = screen.getByLabelText(/filter indexers/i);
    await user.type(filterInput, "1337");
    const clearFiltersBtn = screen.getByRole("button", {
      name: /clear filters/i,
    });
    await user.click(clearFiltersBtn);
    await waitFor(() => expect(document.activeElement).toBe(filterInput));

    // Fail a single card test -> focusable error disclosure trigger opens StatusDisclosurePopover
    const testBtn = screen.getByRole("button", { name: /test 1337x/i });
    await user.click(testBtn);

    const errorTrigger = await screen.findByRole("button", {
      name: /view test error for 1337x/i,
    });
    expect(errorTrigger).toHaveAttribute("aria-expanded", "false");
    expect(errorTrigger).not.toHaveAttribute("title");

    await user.click(errorTrigger);
    expect(errorTrigger).toHaveAttribute("aria-expanded", "true");
    const dialog = screen.getByRole("dialog", { name: /1337x test failed/i });
    expect(dialog).toHaveTextContent(fullErrorMessage);
    expect(
      screen.getByRole("button", { name: /^retest$/i })
    ).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("dialog", { name: /1337x test failed/i })
    ).not.toBeInTheDocument();
    expect(document.activeElement).toBe(errorTrigger);

    vi.restoreAllMocks();
  });

  it("does not re-render untouched IndexerCard instances during batch completions across 50 indexers", async () => {
    const user = userEvent.setup();
    const fiftyIndexers: Indexer[] = Array.from({ length: 50 }, (_, i) => ({
      id: `idx-${i + 1}`,
      name: `Tracker ${i + 1}`,
      site_link: `https://tracker-${i + 1}.example`,
      categories: ["Movies"],
    }));

    const resolvers = new Map<string, (res: IndexerTestResponse) => void>();
    vi.spyOn(indexerApi, "testIndexer").mockImplementation(
      (id) =>
        new Promise<IndexerTestResponse>((resolve) => {
          resolvers.set(id, resolve);
        })
    );

    const badgeSpy = vi.spyOn(indexerUtils, "getIndexerHealthBadge");

    render(
      <IndexerSelectorPanel
        indexers={fiftyIndexers}
        selectionState={{ searchMode: "all", selectedIndexers: [] }}
        onSelectionChange={vi.fn()}
        profiles={[]}
        onApplyProfile={vi.fn()}
      />
    );

    const testFilteredBtn = screen.getByRole("button", {
      name: /test filtered \(50\)/i,
    });
    await user.click(testFilteredBtn);
    await waitFor(() => expect(resolvers.size).toBe(3));

    // Reset spy after initial render + batch start
    badgeSpy.mockClear();

    // Complete 1 indexer -> only the completed card and next queued card should re-render
    await act(async () => {
      resolvers.get("idx-1")?.({
        id: "idx-1",
        status: "ok",
        latency_ms: 42,
        error: null,
        circuit_state: "closed",
        cooldown_remaining_s: 0,
        consecutive_failures: 0,
      });
    });

    await waitFor(() => expect(resolvers.size).toBe(4));
    // With stable onTestIndexer, untouched cards bail out via React.memo (<= 4 renders vs 50)
    expect(badgeSpy.mock.calls.length).toBeLessThanOrEqual(4);

    vi.restoreAllMocks();
  });

  it("calls onPrepareProfiles on expand and save-profile start and closes save form on first optimistic submit", async () => {
    const user = userEvent.setup();
    const onPrepareProfiles = vi.fn();
    const onCreateProfile = vi.fn((name: string, indexerIds: string[]) => ({
      id: "pending-1",
      name: name.trim(),
      indexerIds,
      createdAt: 1,
      updatedAt: 1,
    }));

    render(
      <IndexerSelector
        indexers={[
          { id: "1337x", name: "1337x", site_link: "https://1337x.to" },
        ]}
        loading={false}
        error={null}
        selectionState={{ searchMode: "selected", selectedIndexers: ["1337x"] }}
        onSelectionChange={vi.fn()}
        onRefetch={vi.fn()}
        profiles={[]}
        onCreateProfile={onCreateProfile}
        onPrepareProfiles={onPrepareProfiles}
      />
    );

    await user.click(
      screen.getByRole("button", { name: /expand indexer selection/i })
    );
    expect(onPrepareProfiles).toHaveBeenCalledTimes(1);

    const saveBtn = await screen.findByRole("button", {
      name: /save profile/i,
    });
    await user.click(saveBtn);
    expect(onPrepareProfiles).toHaveBeenCalledTimes(2);

    const input = screen.getByLabelText(/new indexer profile name/i);
    await user.type(input, "My Movies");
    await user.click(screen.getByRole("button", { name: /^save$/i }));

    expect(onCreateProfile).toHaveBeenCalledWith("My Movies", ["1337x"]);
    expect(
      screen.queryByLabelText(/new indexer profile name/i)
    ).not.toBeInTheDocument();
  });
});
