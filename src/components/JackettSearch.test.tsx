import type { ComponentProps } from "react";

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { IndexerSelector as IndexerSelectorType } from "./IndexerSelector";
import JackettSearch from "./JackettSearch";

// Mock react-github-btn to avoid external script network calls in jsdom
vi.mock("react-github-btn", () => ({
  default: () => <div data-testid="github-btn" />,
}));

let indexerSelectorRenderCount = 0;

vi.mock("./IndexerSelector", async (importOriginal) => {
  const actual = await importOriginal<{
    IndexerSelector: typeof IndexerSelectorType;
  }>();
  return {
    ...actual,
    IndexerSelector: (props: ComponentProps<typeof IndexerSelectorType>) => {
      indexerSelectorRenderCount++;
      return <actual.IndexerSelector {...props} />;
    },
  };
});

function mockIndexersFetch() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/downloads/clients")) {
      return new Response(JSON.stringify({ clients: [] }), { status: 200 });
    }
    return new Response(
      JSON.stringify({
        indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
        total: 1,
      }),
      { status: 200 }
    );
  });
}

describe("JackettSearch integration", () => {
  beforeEach(() => {
    localStorage.clear();
    indexerSelectorRenderCount = 0;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("does not re-render sibling components while typing 20 characters in SearchForm", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    vi.stubGlobal("fetch", mockIndexersFetch());

    const user = userEvent.setup();
    render(<JackettSearch />);

    await waitFor(() =>
      expect(screen.getByText(/Indexers \(1\)/i)).toBeInTheDocument()
    );

    const rendersBeforeTyping = indexerSelectorRenderCount;
    const input = screen.getByPlaceholderText(/search for movies/i);
    await user.type(input, "twentycharactershere");

    expect(input).toHaveValue("twentycharactershere");
    expect(indexerSelectorRenderCount).toBe(rendersBeforeTyping);
  });

  it("prunes stale localStorage indexer selections when live /indexers loads", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    localStorage.setItem(
      "jackett-indexer-selection",
      JSON.stringify({
        selectedIndexers: ["removed-tracker"],
        searchMode: "selected",
      })
    );

    vi.stubGlobal("fetch", mockIndexersFetch());

    render(<JackettSearch />);

    await waitFor(() =>
      expect(
        screen.getByText(
          /Removed unavailable indexer from selection: removed-tracker/i
        )
      ).toBeInTheDocument()
    );

    const persisted = JSON.parse(
      localStorage.getItem("jackett-indexer-selection") || "{}"
    );
    expect(persisted).toEqual({ selectedIndexers: [], searchMode: "all" });
  });

  it("retries failed search cleanly without throwing TypeError on Retry click", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    let searchAttempts = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/downloads/clients")) {
        return new Response(JSON.stringify({ clients: [] }), { status: 200 });
      }
      if (url.includes("/indexers")) {
        return new Response(
          JSON.stringify({
            indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
            total: 1,
          }),
          { status: 200 }
        );
      }
      searchAttempts++;
      if (searchAttempts === 1) {
        return new Response(
          JSON.stringify({ detail: "Temporary upstream failure" }),
          { status: 500 }
        );
      }
      return new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(
              new TextEncoder().encode(
                'event: search_complete\ndata: {"completed":["1337x"],"failed":[]}\n\n'
              )
            );
            controller.close();
          },
        }),
        { status: 200 }
      );
    });

    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(<JackettSearch />);

    await waitFor(() =>
      expect(screen.getByText(/Indexers \(1\)/i)).toBeInTheDocument()
    );

    const input = screen.getByPlaceholderText(/search for movies/i);
    await user.type(input, "ubuntu{Enter}");

    await waitFor(() =>
      expect(
        screen.getAllByText("Temporary upstream failure").length
      ).toBeGreaterThanOrEqual(1)
    );

    // Interactive Retry failed button must be outside the polite live status region
    const retryFailedBtn = screen.getByRole("button", {
      name: /retry failed/i,
    });
    expect(retryFailedBtn.closest('[role="status"]')).toBeNull();

    await user.click(screen.getByRole("button", { name: /^retry$/i }));

    await waitFor(() => expect(searchAttempts).toBe(2));
    expect(
      screen.queryByText("Temporary upstream failure")
    ).not.toBeInTheDocument();

    errSpy.mockRestore();
  });

  it("renders skip link, semantic landmarks, heading hierarchy, and supports Ctrl+K/Cmd+K focus shortcut", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    vi.stubGlobal("fetch", mockIndexersFetch());

    const user = userEvent.setup();
    render(<JackettSearch />);

    await waitFor(() =>
      expect(screen.getByText(/Indexers \(1\)/i)).toBeInTheDocument()
    );

    const skipLink = screen.getByRole("link", {
      name: /skip to main content/i,
    });
    expect(skipLink).toHaveAttribute("href", "#main-content");

    const banner = screen.getByRole("banner");
    const main = screen.getByRole("main");
    const search = screen.getByRole("search", { name: /torrent search/i });

    expect(banner).toBeInTheDocument();
    expect(main).toHaveAttribute("id", "main-content");
    expect(main).toHaveAttribute("tabindex", "-1");
    expect(main.contains(banner)).toBe(false);
    expect(main.contains(search)).toBe(true);

    expect(
      screen.getByRole("heading", { level: 1, name: /jackett search/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: /indexers \(1\)/i })
    ).toBeInTheDocument();

    // Blur search input, verify bare '/' does not steal focus, Ctrl+K does
    const input = screen.getByLabelText(/search torrents/i);
    input.blur();
    expect(document.activeElement).not.toBe(input);

    await user.keyboard("/");
    expect(document.activeElement).not.toBe(input);

    await user.keyboard("{Control>}k{/Control}");
    expect(document.activeElement).toBe(input);
  });

  it("renders ZeroResultsState with broaden-query chips, forwards categories, and opens SavedTorrentsDrawer", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    window.history.replaceState({}, "", "/");

    const searchUrls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/downloads/clients")) {
        return new Response(JSON.stringify({ clients: [] }), { status: 200 });
      }
      if (url.includes("/indexers")) {
        return new Response(
          JSON.stringify({
            indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
            total: 1,
          }),
          { status: 200 }
        );
      }
      searchUrls.push(url);
      return new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(
              new TextEncoder().encode(
                'event: search_complete\ndata: {"completed":["1337x"],"failed":[]}\n\n'
              )
            );
            controller.close();
          },
        }),
        { status: 200 }
      );
    });

    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<JackettSearch />);

    await waitFor(() =>
      expect(screen.getByText(/Indexers \(1\)/i)).toBeInTheDocument()
    );

    // Open multi-select Torznab category popover and select Movies (2000)
    await user.click(screen.getByRole("button", { name: /categories/i }));
    await user.click(screen.getByRole("checkbox", { name: /^Movies$/i }));

    const input = screen.getByPlaceholderText(/search for movies/i);
    await user.type(input, "obscure movie 2099{Enter}");

    await waitFor(() =>
      expect(screen.getByText(/No torrents found for/i)).toBeInTheDocument()
    );
    expect(searchUrls[0]).toBe(
      "https://api.example.com/search?query=obscure+movie+2099&categories=2000&include_mirrors=true"
    );

    // Broaden-query chip is rendered for each token
    expect(
      screen.getByRole("button", { name: /remove "2099" from search query/i })
    ).toBeInTheDocument();

    // Open SavedTorrentsDrawer from Header
    await user.click(screen.getByRole("button", { name: /saved torrents/i }));
    expect(
      await screen.findByRole("dialog", { name: /saved torrents/i })
    ).toBeInTheDocument();
  });
});
