import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useDownloadClients } from "./useDownloadClients";

describe("useDownloadClients", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("sanitizes corrupted prefs in localStorage and falls back to default client", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    window.localStorage.setItem(
      "jackett-download-client-prefs",
      JSON.stringify({
        clientId: 12345,
        category: ["bad"],
        paused: "yes",
        tags: "not-an-array",
        savePath: 99,
      })
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              clients: [
                {
                  id: "qbit",
                  name: "qBittorrent",
                  type: "qbittorrent",
                  supports_categories: true,
                  supports_paused: true,
                  supports_tags: true,
                  supports_save_path: true,
                },
              ],
              default_client_id: "qbit",
            }),
            { status: 200 }
          )
      )
    );

    const { result } = renderHook(() => useDownloadClients());

    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.selectedClientId).toBe("qbit");
    expect(result.current.persistedClientId).toBe("");
    expect(result.current.category).toBe("");
    expect(result.current.savePath).toBe("");
  });

  it("falls back to default client when persistedClientId is stale", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    window.localStorage.setItem(
      "jackett-download-client-prefs",
      JSON.stringify({
        clientId: "removed-client",
        category: "movies",
        paused: null,
        tags: null,
        savePath: "",
      })
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              clients: [
                {
                  id: "transmission",
                  name: "Transmission",
                  type: "transmission",
                  supports_categories: false,
                  supports_paused: true,
                  supports_tags: false,
                  supports_save_path: true,
                },
              ],
              default_client_id: "transmission",
            }),
            { status: 200 }
          )
      )
    );

    const { result } = renderHook(() => useDownloadClients());
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.persistedClientId).toBe("removed-client");
    expect(result.current.selectedClientId).toBe("transmission");
  });

  it("applies per-item Torznab routing rules in a single sendBatch request without mutating saved prefs on override", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, _init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/downloads/clients")) {
          return new Response(
            JSON.stringify({
              clients: [
                {
                  id: "qbit",
                  name: "qBittorrent",
                  type: "qbittorrent",
                  supports_categories: true,
                  supports_paused: true,
                  supports_tags: true,
                  supports_save_path: true,
                },
              ],
              default_client_id: "qbit",
            }),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({
            client_id: "qbit",
            total: 2,
            succeeded: 2,
            failed: 0,
            results: [
              { title: "Movie", status: "ok" },
              { title: "Show", status: "ok" },
            ],
          }),
          { status: 200 }
        );
      }
    );
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useDownloadClients());
    await waitFor(() => expect(result.current.status).toBe("ready"));

    act(() => {
      result.current.setCategory("default");
      result.current.setRoutingRule(2000, {
        category: "movies",
        savePath: "/data/movies",
      });
      result.current.setRoutingRule(5000, {
        category: "tv",
        savePath: "/data/tv",
        paused: true,
      });
    });

    await act(async () => {
      await result.current.sendBatch([
        {
          Title: "Movie",
          Category: [2040],
          MagnetUri: "magnet:?xt=urn:btih:111",
          Link: "",
          Details: "",
          Size: 1000,
          Seeders: 10,
          Leechers: 1,
          InfoHash: null,
          Year: null,
          IndexerId: "idx",
        },
        {
          Title: "Show",
          Category: [5070],
          MagnetUri: "magnet:?xt=urn:btih:222",
          Link: "",
          Details: "",
          Size: 1000,
          Seeders: 10,
          Leechers: 1,
          InfoHash: null,
          Year: null,
          IndexerId: "idx",
        },
      ]);
    });

    const sendCall = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith("/downloads/send")
    );
    expect(sendCall).toBeDefined();
    const body = JSON.parse(
      String((sendCall?.[1] as RequestInit | undefined)?.body ?? "{}")
    );
    expect(body.items).toHaveLength(2);
    expect(body.items[0]).toMatchObject({
      title: "Movie",
      category: "movies",
      save_path: "/data/movies",
    });
    expect(body.items[1]).toMatchObject({
      title: "Show",
      category: "tv",
      save_path: "/data/tv",
      paused: true,
    });
    // Saved default category remains untouched
    expect(result.current.category).toBe("default");
    // Top-level defaults are omitted in favor of per-item resolution
    expect(body.category).toBeUndefined();
    expect(body.save_path).toBeUndefined();
    expect(body.tags).toBeUndefined();
    expect(body.paused).toBeUndefined();
  });

  it("omits top-level defaults and routes cleared overrides to client defaults in mixed batch sends", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, _init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/downloads/clients")) {
          return new Response(
            JSON.stringify({
              clients: [
                {
                  id: "qbit",
                  name: "qBittorrent",
                  type: "qbittorrent",
                  default_category: "client-default",
                  default_save_path: "/downloads/default",
                  supports_categories: true,
                  supports_paused: true,
                  supports_tags: true,
                  supports_save_path: true,
                },
              ],
              default_client_id: "qbit",
            }),
            { status: 200 }
          );
        }
        return new Response(
          JSON.stringify({
            client_id: "qbit",
            queued: 2,
            failed: 0,
            results: [
              { index: 0, id: "1", title: "Movie", status: "queued" },
              { index: 1, id: "2", title: "Show", status: "queued" },
            ],
          }),
          { status: 200 }
        );
      }
    );
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useDownloadClients());
    await waitFor(() => expect(result.current.status).toBe("ready"));

    act(() => {
      result.current.setCategory("global-cat");
      result.current.setSavePath("/global/path");
      result.current.setPaused(true);
      result.current.setTags(["global-tag"]);
    });

    await act(async () => {
      await result.current.sendBatch(
        [
          {
            Title: "Movie",
            Category: [2040],
            MagnetUri: "magnet:?xt=urn:btih:111",
            Link: "",
            Details: "",
            Size: 1000,
            Seeders: 10,
            Leechers: 1,
            InfoHash: null,
            Year: null,
            IndexerId: "idx",
          },
          {
            Title: "Show",
            Category: [5070],
            MagnetUri: "magnet:?xt=urn:btih:222",
            Link: "",
            Details: "",
            Size: 1000,
            Seeders: 10,
            Leechers: 1,
            InfoHash: null,
            Year: null,
            IndexerId: "idx",
          },
        ],
        {
          groupOverrides: {
            "5000": { category: "", savePath: "", tags: [], paused: false },
          },
        }
      );
    });

    const sendCall = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith("/downloads/send")
    );
    const body = JSON.parse(
      String((sendCall?.[1] as RequestInit | undefined)?.body ?? "{}")
    );
    expect(body.category).toBeUndefined();
    expect(body.save_path).toBeUndefined();
    expect(body.tags).toBeUndefined();
    expect(body.paused).toBeUndefined();

    // Unmodified Movies group receives global prefs
    expect(body.items[0]).toMatchObject({
      title: "Movie",
      category: "global-cat",
      save_path: "/global/path",
      tags: ["global-tag"],
      paused: true,
    });
    // Cleared TV group omits category & save_path (client defaults) and keeps explicit tags: [] / paused: false
    expect(body.items[1].category).toBeUndefined();
    expect(body.items[1].save_path).toBeUndefined();
    expect(body.items[1].tags).toEqual([]);
    expect(body.items[1].paused).toBe(false);
  });

  it("preserves ready status when refreshClients fails with an already-loaded client and clears error on recovery", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    let attempt = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        attempt += 1;
        if (attempt === 2) {
          return new Response(JSON.stringify({ detail: "Temporary outage" }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(
          JSON.stringify({
            clients: [
              {
                id: "qbit",
                name: "qBittorrent",
                type: "qbittorrent",
                supports_categories: true,
                supports_paused: true,
                supports_tags: true,
                supports_save_path: true,
              },
            ],
            default_client_id: "qbit",
          }),
          { status: 200 }
        );
      })
    );

    const { result } = renderHook(() => useDownloadClients());
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.error).toBeNull();

    await act(async () => {
      await result.current.refreshClients();
    });
    expect(result.current.status).toBe("ready");
    expect(result.current.error).toContain("Temporary outage");
    expect(result.current.activeClient?.id).toBe("qbit");

    await act(async () => {
      await result.current.refreshClients();
    });
    expect(result.current.status).toBe("ready");
    expect(result.current.error).toBeNull();
  });
});
