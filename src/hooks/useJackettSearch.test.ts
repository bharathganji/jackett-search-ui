import { type ReactNode, StrictMode, createElement } from "react";

import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LiveAnnouncerProvider } from "@/components/LiveAnnouncer";

import {
  shouldFocusSearchOnKeyDown,
  useJackettSearch,
} from "./useJackettSearch";

function makeKeyEvent(
  init: KeyboardEventInit & { target?: EventTarget | null }
): KeyboardEvent {
  const { target, ...eventInit } = init;
  const event = new KeyboardEvent("keydown", eventInit);
  if (target !== undefined) {
    Object.defineProperty(event, "target", { value: target });
  }
  return event;
}

describe("shouldFocusSearchOnKeyDown", () => {
  it("matches Ctrl+K, Cmd+K, and uppercase K (Caps Lock)", () => {
    expect(
      shouldFocusSearchOnKeyDown(makeKeyEvent({ key: "k", ctrlKey: true }))
    ).toBe(true);
    expect(
      shouldFocusSearchOnKeyDown(makeKeyEvent({ key: "k", metaKey: true }))
    ).toBe(true);
    expect(
      shouldFocusSearchOnKeyDown(makeKeyEvent({ key: "K", ctrlKey: true }))
    ).toBe(true);
  });

  it("rejects bare '/' and extra Alt or Shift modifiers", () => {
    expect(shouldFocusSearchOnKeyDown(makeKeyEvent({ key: "/" }))).toBe(false);
    expect(shouldFocusSearchOnKeyDown(makeKeyEvent({ key: "k" }))).toBe(false);
    expect(
      shouldFocusSearchOnKeyDown(
        makeKeyEvent({ key: "k", ctrlKey: true, altKey: true })
      )
    ).toBe(false);
    expect(
      shouldFocusSearchOnKeyDown(
        makeKeyEvent({ key: "k", ctrlKey: true, shiftKey: true })
      )
    ).toBe(false);
  });

  it("ignores composing events and editable targets (input, textarea, select, contentEditable)", () => {
    expect(
      shouldFocusSearchOnKeyDown(
        makeKeyEvent({ key: "k", ctrlKey: true, isComposing: true })
      )
    ).toBe(false);

    const input = document.createElement("input");
    const textarea = document.createElement("textarea");
    const select = document.createElement("select");
    const editableDiv = document.createElement("div");
    Object.defineProperty(editableDiv, "isContentEditable", { value: true });

    expect(
      shouldFocusSearchOnKeyDown(
        makeKeyEvent({ key: "k", ctrlKey: true, target: input })
      )
    ).toBe(false);
    expect(
      shouldFocusSearchOnKeyDown(
        makeKeyEvent({ key: "k", ctrlKey: true, target: textarea })
      )
    ).toBe(false);
    expect(
      shouldFocusSearchOnKeyDown(
        makeKeyEvent({ key: "k", ctrlKey: true, target: select })
      )
    ).toBe(false);
    expect(
      shouldFocusSearchOnKeyDown(
        makeKeyEvent({ key: "k", ctrlKey: true, target: editableDiv })
      )
    ).toBe(false);

    // Non-HTMLElement targets like document or window do not throw
    expect(
      shouldFocusSearchOnKeyDown(
        makeKeyEvent({ key: "k", ctrlKey: true, target: document })
      )
    ).toBe(true);
  });
});

describe("useJackettSearch", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("clears the client search cache when refetchIndexers is called", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");

    const makeSse = () =>
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(
              new TextEncoder().encode(
                'data: {"Title":"Ubuntu","Link":"magnet:?xt=1","InfoHash":"h1","Seeders":10,"Leechers":1,"Size":100,"IndexerId":"1337x","Year":2024,"Details":"https://e.com"}\n\n' +
                  'event: search_complete\ndata: {"completed":["1337x"],"failed":[]}\n\n'
              )
            );
            controller.close();
          },
        }),
        { status: 200, headers: { "Content-Type": "text/event-stream" } }
      );

    let searchCallCount = 0;
    let indexersCallCount = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/downloads/clients")) {
        return new Response(JSON.stringify({ clients: [] }), { status: 200 });
      }
      if (url.includes("/downloads/torrents")) {
        return new Response(JSON.stringify({ items: [] }), { status: 503 });
      }
      if (url.includes("/indexers")) {
        indexersCallCount++;
        return new Response(
          JSON.stringify({
            indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
            total: 1,
          }),
          { status: 200 }
        );
      }
      searchCallCount++;
      return makeSse();
    });

    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useJackettSearch(), {
      wrapper: LiveAnnouncerProvider,
    });

    await waitFor(() => expect(result.current.indexers).toHaveLength(1));

    await act(async () => {
      result.current.fetchDataJackettWrapper("ubuntu");
    });
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(indexersCallCount).toBe(1);
    expect(searchCallCount).toBe(1);

    // Cached before refetch
    await act(async () => {
      result.current.fetchDataJackettWrapper("ubuntu");
    });
    expect(searchCallCount).toBe(1);

    // Refetch clears cache
    await act(async () => {
      await result.current.refetchIndexers(true);
    });
    expect(indexersCallCount).toBe(2);

    // Searching again now hits the network
    await act(async () => {
      result.current.fetchDataJackettWrapper("ubuntu");
    });
    await waitFor(() => expect(searchCallCount).toBe(2));
  });

  it("reconciles stale saved indexer selection cleanly under StrictMode", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    localStorage.setItem(
      "jackett-indexer-selection",
      JSON.stringify({
        searchMode: "selected",
        selectedIndexers: ["stale-indexer", "1337x"],
      })
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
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
      })
    );

    const StrictWrapper = ({ children }: { children: ReactNode }) =>
      createElement(
        StrictMode,
        null,
        createElement(LiveAnnouncerProvider, null, children)
      );

    const { result } = renderHook(() => useJackettSearch(), {
      wrapper: StrictWrapper,
    });

    await waitFor(() =>
      expect(result.current.indexerSelection.selectedIndexers).toEqual([
        "1337x",
      ])
    );
    expect(result.current.indexerSelection.searchMode).toBe("selected");
  });

  it("hydrates initial ?q= URL search cleanly under React StrictMode without hanging in loading state", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    window.history.replaceState({}, "", "/?q=ubuntu");

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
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
                  'data: {"Title":"Ubuntu 24.04","Link":"magnet:?xt=1","InfoHash":"h1","Seeders":10,"Leechers":1,"Size":100,"IndexerId":"1337x","Year":2024,"Details":"https://e.com"}\n\n' +
                    'event: search_complete\ndata: {"completed":["1337x"],"failed":[]}\n\n'
                )
              );
              controller.close();
            },
          }),
          { status: 200, headers: { "Content-Type": "text/event-stream" } }
        );
      })
    );

    const StrictWrapper = ({ children }: { children: ReactNode }) =>
      createElement(
        StrictMode,
        null,
        createElement(LiveAnnouncerProvider, null, children)
      );

    const { result } = renderHook(() => useJackettSearch(), {
      wrapper: StrictWrapper,
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
      expect(result.current.results).toHaveLength(1);
    });
    expect(result.current.results[0]?.Title).toBe("Ubuntu 24.04");
    window.history.replaceState({}, "", "/");
  });

  it("resets query, results, categories, filters, facets, sort, indexerStatuses, and URL search params on handleClearSearch", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    window.history.replaceState(
      {},
      "",
      "/?q=ubuntu&cat=2000&f=iso&sort=Size&dir=asc&fl=1&indexers=1337x"
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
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
                  'data: {"Title":"Ubuntu 24.04 ISO","Link":"magnet:?xt=1","InfoHash":"h1","Seeders":10,"Leechers":1,"Size":100,"IndexerId":"1337x","Year":2024,"Details":"https://e.com"}\n\n' +
                    'event: search_complete\ndata: {"completed":["1337x"],"failed":[]}\n\n'
                )
              );
              controller.close();
            },
          }),
          { status: 200, headers: { "Content-Type": "text/event-stream" } }
        );
      })
    );

    const { result } = renderHook(() => useJackettSearch(), {
      wrapper: LiveAnnouncerProvider,
    });

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
      expect(result.current.results).toHaveLength(1);
    });
    expect(result.current.selectedCategories).toEqual([2000]);
    expect(result.current.filterInput).toBe("iso");
    expect(result.current.sortField).toBe("Size");
    expect(result.current.sortDirection).toBe("asc");
    expect(result.current.facetFilters.freeleechOnly).toBe(true);
    expect(Object.keys(result.current.indexerStatuses)).toContain("1337x");

    act(() => {
      result.current.handleClearSearch();
    });

    expect(result.current.hasSearched).toBe(false);
    expect(result.current.activeSearchQuery).toBe("");
    expect(result.current.results).toEqual([]);
    expect(result.current.error).toBeNull();
    expect(result.current.info).toBeNull();
    expect(result.current.selectedCategories).toEqual([]);
    expect(result.current.selectedIndexerFilters).toEqual([]);
    expect(result.current.filterInput).toBe("");
    expect(result.current.sortField).toBe("Seeders");
    expect(result.current.sortDirection).toBe("desc");
    expect(result.current.facetFilters.freeleechOnly).toBe(false);
    expect(result.current.indexerStatuses).toEqual({});
    expect(window.location.search).toBe("");
  });

  it("does not trigger post-load fallback when user runs a manual search before /indexers finishes", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    window.history.replaceState(
      {},
      "",
      "/?q=stale-url-query&indexers=removed-indexer"
    );

    let resolveIndexers!: (res: Response) => void;
    const searchUrls: string[] = [];

    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/downloads/clients")) {
          return Promise.resolve(
            new Response(JSON.stringify({ clients: [] }), { status: 200 })
          );
        }
        if (url.includes("/downloads/torrents")) {
          return Promise.resolve(
            new Response(JSON.stringify({ torrents: [] }), { status: 200 })
          );
        }
        if (url.includes("/indexers")) {
          return new Promise<Response>((resolve) => {
            resolveIndexers = resolve;
          });
        }
        if (url.includes("/search")) {
          searchUrls.push(url);
        }
        return Promise.resolve(
          new Response(
            new ReadableStream<Uint8Array>({
              start(controller) {
                controller.enqueue(
                  new TextEncoder().encode(
                    'data: {"Title":"Manual Result","Link":"magnet:?xt=1","InfoHash":"h1","Seeders":10,"Leechers":1,"Size":100,"IndexerId":"1337x","Year":2024,"Details":"https://e.com"}\n\n' +
                      'event: search_complete\ndata: {"completed":["1337x"],"failed":[]}\n\n'
                  )
                );
                controller.close();
              },
            }),
            { status: 200, headers: { "Content-Type": "text/event-stream" } }
          )
        );
      })
    );

    const { result } = renderHook(() => useJackettSearch(), {
      wrapper: LiveAnnouncerProvider,
    });

    // Optimistic initial search starts in parallel with /indexers
    await waitFor(() => expect(searchUrls).toHaveLength(1));

    // User initiates a manual search while /indexers is still in-flight
    await act(async () => {
      result.current.fetchDataJackettWrapper("manual-query");
    });

    await waitFor(() => expect(searchUrls).toHaveLength(2));
    expect(searchUrls[1]).toContain("manual-query");

    // Now /indexers resolves without `removed-indexer` — post-load fallback must NOT fire
    await act(async () => {
      resolveIndexers(
        new Response(
          JSON.stringify({
            indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
            total: 1,
          }),
          { status: 200 }
        )
      );
      await Promise.resolve();
    });

    await waitFor(() => expect(result.current.indexersLoaded).toBe(true));
    expect(searchUrls).toHaveLength(2);
    expect(result.current.activeSearchQuery).toBe("manual-query");
    window.history.replaceState({}, "", "/");
  });

  it("does not trigger post-load fallback when user clears search before /indexers finishes", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    window.history.replaceState(
      {},
      "",
      "/?q=stale-url-query&indexers=removed-indexer"
    );

    let resolveIndexers!: (res: Response) => void;
    const searchUrls: string[] = [];

    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/downloads/clients")) {
          return Promise.resolve(
            new Response(JSON.stringify({ clients: [] }), { status: 200 })
          );
        }
        if (url.includes("/downloads/torrents")) {
          return Promise.resolve(
            new Response(JSON.stringify({ torrents: [] }), { status: 200 })
          );
        }
        if (url.includes("/indexers")) {
          return new Promise<Response>((resolve) => {
            resolveIndexers = resolve;
          });
        }
        if (url.includes("/search")) {
          searchUrls.push(url);
        }
        return Promise.resolve(
          new Response("", {
            status: 200,
            headers: { "Content-Type": "text/event-stream" },
          })
        );
      })
    );

    const { result } = renderHook(() => useJackettSearch(), {
      wrapper: LiveAnnouncerProvider,
    });

    await waitFor(() => expect(searchUrls).toHaveLength(1));

    act(() => {
      result.current.handleClearSearch();
    });

    await act(async () => {
      resolveIndexers(
        new Response(
          JSON.stringify({
            indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
            total: 1,
          }),
          { status: 200 }
        )
      );
      await Promise.resolve();
    });

    await waitFor(() => expect(result.current.indexersLoaded).toBe(true));
    // No fallback search dispatched after user cleared
    expect(searchUrls).toHaveLength(1);
    expect(result.current.hasSearched).toBe(false);
    window.history.replaceState({}, "", "/");
  });

  it("dispatches POST /api/search/multiple in parallel with slow GET /api/indexers so first result arrives before indexers resolve", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    window.history.replaceState(
      {},
      "",
      "/?q=matrix&indexers=indexer-a,indexer-b"
    );

    const INDEXERS_DELAY_MS = 350;
    const SEARCH_TTFB_MS = 30;
    const startTime = performance.now();
    let searchStartedAt = 0;
    let indexersResolvedAt = 0;

    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/downloads/clients")) {
          return Promise.resolve(
            new Response(JSON.stringify({ clients: [] }), { status: 200 })
          );
        }
        if (url.includes("/downloads/torrents")) {
          return Promise.resolve(
            new Response(JSON.stringify({ torrents: [] }), { status: 200 })
          );
        }
        if (url.includes("/indexers")) {
          return new Promise<Response>((resolve) => {
            setTimeout(() => {
              indexersResolvedAt = performance.now();
              resolve(
                new Response(
                  JSON.stringify({
                    indexers: [
                      { id: "indexer-a", site_link: "https://a.example.com" },
                      { id: "indexer-b", site_link: "https://b.example.com" },
                    ],
                    total: 2,
                  }),
                  { status: 200 }
                )
              );
            }, INDEXERS_DELAY_MS);
          });
        }
        if (url.includes("/search/multiple")) {
          searchStartedAt = performance.now();
          return new Promise<Response>((resolve) => {
            setTimeout(() => {
              resolve(
                new Response(
                  new ReadableStream<Uint8Array>({
                    start(controller) {
                      controller.enqueue(
                        new TextEncoder().encode(
                          'data: {"Title":"The.Matrix.1999.1080p","Link":"magnet:?xt=1","InfoHash":"m1","Seeders":50,"Leechers":2,"Size":1000,"IndexerId":"indexer-a","Year":1999,"Details":"https://e.com"}\n\n' +
                            'event: search_complete\ndata: {"completed":["indexer-a","indexer-b"],"failed":[]}\n\n'
                        )
                      );
                      controller.close();
                    },
                  }),
                  {
                    status: 200,
                    headers: { "Content-Type": "text/event-stream" },
                  }
                )
              );
            }, SEARCH_TTFB_MS);
          });
        }
        return Promise.resolve(new Response("", { status: 200 }));
      })
    );

    const { result } = renderHook(() => useJackettSearch(), {
      wrapper: LiveAnnouncerProvider,
    });

    await waitFor(() =>
      expect(result.current.results.length).toBeGreaterThan(0)
    );
    const firstResultElapsedMs = performance.now() - startTime;

    expect(searchStartedAt).toBeGreaterThan(0);
    // First result must arrive well before /api/indexers settles
    expect(indexersResolvedAt).toBe(0);
    expect(firstResultElapsedMs).toBeLessThan(INDEXERS_DELAY_MS);

    await waitFor(() => expect(result.current.indexersLoaded).toBe(true));
    expect(searchStartedAt).toBeLessThan(indexersResolvedAt);
    window.history.replaceState({}, "", "/");
  });

  it("starts all-indexers URL search while GET /api/indexers is pending and backfills pending indexers mid-stream", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    window.history.replaceState({}, "", "/?q=ubuntu");

    let resolveIndexers!: (res: Response) => void;
    let streamController!: ReadableStreamDefaultController<Uint8Array>;
    const searchUrls: string[] = [];

    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/downloads/clients")) {
          return Promise.resolve(
            new Response(JSON.stringify({ clients: [] }), { status: 200 })
          );
        }
        if (url.includes("/downloads/torrents")) {
          return Promise.resolve(
            new Response(JSON.stringify({ torrents: [] }), { status: 200 })
          );
        }
        if (url.includes("/indexers")) {
          return new Promise<Response>((resolve) => {
            resolveIndexers = resolve;
          });
        }
        if (url.includes("/search")) {
          searchUrls.push(url);
          return Promise.resolve(
            new Response(
              new ReadableStream<Uint8Array>({
                start(controller) {
                  streamController = controller;
                  controller.enqueue(
                    new TextEncoder().encode(
                      "event: indexer_complete\ndata: 1337x\n\n"
                    )
                  );
                },
              }),
              {
                status: 200,
                headers: { "Content-Type": "text/event-stream" },
              }
            )
          );
        }
        return Promise.resolve(new Response("{}", { status: 200 }));
      })
    );

    const { result } = renderHook(() => useJackettSearch(), {
      wrapper: LiveAnnouncerProvider,
    });

    // Search fires immediately while indexers are still loading
    await waitFor(() => expect(searchUrls).toHaveLength(1));
    expect(result.current.indexersLoaded).toBe(false);
    await waitFor(() =>
      expect(result.current.indexerStatuses["1337x"]?.status).toBe("empty")
    );

    // Indexers load mid-stream: nyaa should backfill as pending without overwriting 1337x
    await act(async () => {
      resolveIndexers(
        new Response(
          JSON.stringify({
            indexers: [
              { id: "1337x", site_link: "https://1337x.to" },
              { id: "nyaa", site_link: "https://nyaa.si" },
            ],
            total: 2,
          }),
          { status: 200 }
        )
      );
      await Promise.resolve();
    });

    await waitFor(() =>
      expect(result.current.indexerStatuses["nyaa"]?.status).toBe("pending")
    );
    expect(result.current.indexerStatuses["1337x"]?.status).toBe("empty");
    expect(searchUrls).toHaveLength(1);

    // Stream completes and reconciles pending nyaa cleanly
    await act(async () => {
      streamController.enqueue(
        new TextEncoder().encode(
          'event: search_complete\ndata: {"completed":["1337x","nyaa"],"failed":[]}\n\n'
        )
      );
      streamController.close();
    });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.indexerStatuses["nyaa"]?.status).toBe("empty");
    window.history.replaceState({}, "", "/");
  });
});
