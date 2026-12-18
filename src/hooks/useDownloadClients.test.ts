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
  });
});
