import type { ComponentProps } from "react";

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import type { IndexerSelector as IndexerSelectorType } from "./IndexerSelector";
import JackettSearch from "./JackettSearch";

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
  beforeAll(async () => {
    await Promise.all([
      import("./lazy/SearchPipelineController"),
      import("./lazy/DownloadsSubsystemController"),
      import("./lazy/StudioAndListsController"),
      import("./JackettDrawers"),
      import("./ZeroResultsState"),
      import("./IndexerChips"),
      import("./ResultsTable"),
      import("./SearchSuggestions"),
      import("./InfoDisplay"),
      import("./search/SearchStatusBar"),
      import("./SkeletonLoader"),
      import("./ErrorDisplay"),
    ]);
  }, 15_000);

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
      if (url.includes("/downloads/torrents")) {
        return new Response(JSON.stringify({ items: [] }), { status: 503 });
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
    const retryFailedBtn = await screen.findByRole("button", {
      name: /retry failed/i,
    });
    expect(retryFailedBtn.closest('[role="status"]')).toBeNull();

    await user.click(await screen.findByRole("button", { name: /^retry$/i }));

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
      if (url.includes("/downloads/torrents")) {
        return new Response(JSON.stringify({ items: [] }), { status: 503 });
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
    await user.click(
      await screen.findByRole("checkbox", { name: /^Movies$/i })
    );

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
    await user.click(
      screen.getByRole("button", { name: /saved\s*0\s*torrents/i })
    );
    expect(
      await screen.findByRole("dialog", { name: /saved torrents/i })
    ).toBeInTheDocument();
  });

  it("returns to the clean homepage landing state and clears URL search params via header logo, Home, and New search controls", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    window.history.replaceState({}, "", "/");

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
      return new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(
              new TextEncoder().encode(
                'data: {"Title":"Ubuntu 24.04 LTS","Link":"magnet:?xt=urn:btih:abc","InfoHash":"abc","Seeders":42,"Leechers":3,"Size":2147483648,"IndexerId":"1337x","Year":2024,"Details":"https://1337x.to/torrent/1"}\n\n' +
                  'event: search_complete\ndata: {"completed":["1337x"],"failed":[]}\n\n'
              )
            );
            controller.close();
          },
        }),
        { status: 200, headers: { "Content-Type": "text/event-stream" } }
      );
    });

    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<JackettSearch />);

    await waitFor(() =>
      expect(screen.getByText(/Indexers \(1\)/i)).toBeInTheDocument()
    );

    // Home action button is hidden on initial landing state
    expect(
      screen.queryByRole("button", { name: /^home$/i })
    ).not.toBeInTheDocument();

    // Perform a search
    const input = screen.getByPlaceholderText(/search for movies/i);
    await user.type(input, "ubuntu{Enter}");

    await waitFor(() =>
      expect(screen.getByText(/Search finished/i)).toBeInTheDocument()
    );
    expect(window.location.search).toContain("q=ubuntu");
    expect(screen.getByRole("button", { name: /^home$/i })).toBeInTheDocument();
    const newSearchBtn = screen.getByRole("button", { name: /new search/i });
    expect(newSearchBtn).toBeInTheDocument();
    expect(newSearchBtn.closest('[role="status"]')).toBeNull();

    // 1. Click header logo/title link to return to homepage
    await user.click(
      screen.getByRole("link", {
        name: /jackett search.*return to homepage/i,
      })
    );

    await waitFor(() => {
      expect(window.location.search).toBe("");
      expect(screen.queryByText(/Search finished/i)).not.toBeInTheDocument();
    });
    expect(input).toHaveValue("");
    expect(document.activeElement).toBe(input);
    expect(
      screen.queryByRole("button", { name: /^home$/i })
    ).not.toBeInTheDocument();

    // 2. Search again and reset via the header "Home" button
    await user.type(input, "ubuntu{Enter}");
    await waitFor(() =>
      expect(screen.getByText(/Search finished/i)).toBeInTheDocument()
    );
    expect(window.location.search).toContain("q=ubuntu");

    await user.click(screen.getByRole("button", { name: /^home$/i }));
    await waitFor(() => {
      expect(window.location.search).toBe("");
      expect(screen.queryByText(/Search finished/i)).not.toBeInTheDocument();
    });
    expect(input).toHaveValue("");
    expect(document.activeElement).toBe(input);

    // 3. Search again and reset via the status bar "New search" button
    await user.type(input, "ubuntu{Enter}");
    await waitFor(() =>
      expect(screen.getByText(/Search finished/i)).toBeInTheDocument()
    );
    expect(window.location.search).toContain("q=ubuntu");

    await user.click(screen.getByRole("button", { name: /new search/i }));
    await waitFor(() => {
      expect(window.location.search).toBe("");
      expect(screen.queryByText(/Search finished/i)).not.toBeInTheDocument();
    });
    expect(input).toHaveValue("");
    expect(document.activeElement).toBe(input);
  });

  it("shows only SearchStatusBar cancellation state without duplicate Information banner when user cancels an active search", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    window.history.replaceState({}, "", "/");

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/downloads/clients")) {
        return new Response(JSON.stringify({ clients: [] }), { status: 200 });
      }
      if (url.includes("/downloads/torrents")) {
        return new Response(JSON.stringify({ items: [] }), { status: 503 });
      }
      if (url.includes("/indexers")) {
        return new Response(
          JSON.stringify({
            indexers: [
              { id: "1337x", site_link: "https://1337x.to" },
              { id: "yts", site_link: "https://yts.mx" },
            ],
            total: 2,
          }),
          { status: 200 }
        );
      }
      return new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(
              new TextEncoder().encode(
                'data: {"Title":"Ubuntu 24.04 LTS","Link":"magnet:?xt=urn:btih:abc","InfoHash":"abc","Seeders":42,"Leechers":3,"Size":2147483648,"IndexerId":"1337x","Year":2024,"Details":"https://1337x.to/torrent/1"}\n\n'
              )
            );
            // Keep stream open until user cancels
          },
        }),
        { status: 200, headers: { "Content-Type": "text/event-stream" } }
      );
    });

    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<JackettSearch />);

    await waitFor(() =>
      expect(screen.getByText(/Indexers \(2\)/i)).toBeInTheDocument()
    );

    const input = screen.getByPlaceholderText(/search for movies/i);
    await user.type(input, "ubuntu{Enter}");

    const cancelBtn = await screen.findByRole("button", { name: /cancel/i });
    await user.click(cancelBtn);

    await waitFor(() =>
      expect(screen.getByText(/Search cancelled/i)).toBeInTheDocument()
    );
    expect(
      screen.getByRole("button", { name: /new search/i })
    ).toBeInTheDocument();
    // Duplicate InfoDisplay banner must be suppressed when SearchStatusBar displays cancellation
    expect(
      screen.queryByText("Search cancelled by user")
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Information")).not.toBeInTheDocument();
  });

  it("supports end-to-end Incognito mode: strips URL, suppresses history/recent searches/cache, and cleans state on exit", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    localStorage.setItem(
      "jackett-recent-searches",
      JSON.stringify(["preexisting-query"])
    );
    window.history.replaceState({}, "", "/");

    let streamFetchCount = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/downloads/clients")) {
        return new Response(JSON.stringify({ clients: [] }), { status: 200 });
      }
      if (url.includes("/downloads/torrents")) {
        return new Response(JSON.stringify({ items: [] }), { status: 200 });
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
      if (url.includes("/search")) {
        streamFetchCount++;
      }
      return new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            const encoder = new TextEncoder();
            controller.enqueue(
              encoder.encode(
                'data: {"Title":"Incognito Linux ISO","Link":"magnet:?xt=urn:btih:incog123","InfoHash":"incog123","Seeders":77,"Leechers":2,"Size":1073741824,"IndexerId":"1337x","Year":2026,"Details":"https://1337x.to/torrent/incog"}\n\n'
              )
            );
            controller.enqueue(
              encoder.encode('event: search_complete\ndata: {"total":1}\n\n')
            );
            controller.close();
          },
        }),
        { status: 200, headers: { "Content-Type": "text/event-stream" } }
      );
    });

    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<JackettSearch />);

    await waitFor(() =>
      expect(screen.getByText(/Indexers \(1\)/i)).toBeInTheDocument()
    );

    // Enable Incognito mode via header toggle
    const incognitoBtn = screen.getByRole("button", {
      name: /enable incognito mode/i,
    });
    expect(incognitoBtn).toHaveAttribute("aria-pressed", "false");
    await user.click(incognitoBtn);

    expect(
      screen.getByRole("button", { name: /exit incognito mode/i })
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("region", { name: /incognito mode active/i })
    ).toBeInTheDocument();

    // Perform a search while Incognito is active
    const input = screen.getByPlaceholderText(/search for movies/i);
    await user.type(input, "incognito linux{Enter}");

    await waitFor(() =>
      expect(screen.getByText(/Search finished/i)).toBeInTheDocument()
    );
    expect(streamFetchCount).toBe(1);
    expect(screen.getByRole("button", { name: /^home$/i })).toBeInTheDocument();

    // URL query params and Recent Searches must remain untouched
    expect(window.location.search).toBe("");
    expect(
      JSON.parse(localStorage.getItem("jackett-recent-searches") || "[]")
    ).toEqual(["preexisting-query"]);

    // Re-running the same search bypasses the in-memory cache (triggers a 2nd stream fetch)
    await user.click(screen.getByRole("button", { name: /^search$/i }));
    await waitFor(() => expect(streamFetchCount).toBe(2));

    // Exit Incognito via banner button -> clears input, results, status bar, banner, and URL
    const exitBannerBtn = screen.getByRole("button", {
      name: /^exit incognito$/i,
    });
    await user.click(exitBannerBtn);

    await waitFor(() => {
      expect(
        screen.queryByRole("region", { name: /incognito mode active/i })
      ).not.toBeInTheDocument();
    });
    expect(input).toHaveValue("");
    expect(screen.queryByText(/Search finished/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^home$/i })
    ).not.toBeInTheDocument();
    expect(window.location.search).toBe("");
  });
});
