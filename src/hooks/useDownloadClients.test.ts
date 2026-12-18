import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { useDownloadClients } from "./useDownloadClients";

vi.mock("@/lib/toast", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

const sampleResult: JackettSearchResult = {
  Title: "Ubuntu 24.04 LTS",
  IndexerId: "linuxtracker",
  Size: 5_000_000_000,
  Seeders: 500,
  Leechers: 12,
  InfoHash: "1234567890abcdef1234567890abcdef12345678",
  Year: 2024,
  MagnetUri: "magnet:?xt=urn:btih:1234567890abcdef1234567890abcdef12345678",
  Link: "https://linuxtracker.example/ubuntu.torrent",
  Details: "https://linuxtracker.example/details/1",
};

describe("useDownloadClients", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
  });

  it("degrades gracefully when /api/downloads/clients returns 404", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: "Not found" }), { status: 404 })
    );

    const { result } = renderHook(() => useDownloadClients());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.clients).toEqual([]);
    expect(result.current.hasRemoteClient).toBe(false);
    expect(result.current.activeClient).toBeNull();
  });

  it("discovers configured clients, persists preferences, and sends single & batch items", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation((input) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url.includes("/downloads/clients")) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                clients: [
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
                ],
                default_client_id: "qbit",
              }),
              { status: 200, headers: { "Content-Type": "application/json" } }
            )
          );
        }
        if (url.includes("/downloads/send")) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                client_id: "qbit",
                queued: 1,
                failed: 0,
                results: [
                  {
                    index: 0,
                    id: "1234567890abcdef1234567890abcdef12345678",
                    title: "Ubuntu 24.04 LTS",
                    status: "queued",
                    error: null,
                  },
                ],
              }),
              { status: 200, headers: { "Content-Type": "application/json" } }
            )
          );
        }
        return Promise.resolve(new Response("{}", { status: 404 }));
      });

    const { result } = renderHook(() => useDownloadClients());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.hasRemoteClient).toBe(true);
    expect(result.current.activeClient?.id).toBe("qbit");
    expect(result.current.activeClient?.reachable).toBe(true);
    expect(result.current.activeClient?.default_category).toBe("movies");
    expect(result.current.paused).toBe(false);

    act(() => {
      result.current.setCategory("movies");
      result.current.setPaused(true);
    });

    let ok = false;
    await act(async () => {
      ok = await result.current.sendSingle(sampleResult);
    });

    expect(ok).toBe(true);
    const sendCall = fetchMock.mock.calls.find(([url]) =>
      String(url).includes("/downloads/send")
    );
    expect(sendCall).toBeDefined();
    const body = JSON.parse(String(sendCall?.[1]?.body));
    expect(body.client_id).toBe("qbit");
    expect(body.category).toBe("movies");
    expect(body.paused).toBe(true);
    expect(body.items).toHaveLength(1);
    expect(body.items[0].id).toBeTruthy();
    expect(body.items[0].title).toBe("Ubuntu 24.04 LTS");

    await act(async () => {
      const batchRes = await result.current.sendBatch([sampleResult]);
      expect(batchRes?.queued).toBe(1);
    });

    // Switching to Transmission inherits its default_paused: true
    act(() => {
      result.current.setSelectedClientId("trans");
    });
    expect(result.current.activeClient?.id).toBe("trans");
    expect(result.current.activeClient?.reachable).toBe(false);
    expect(result.current.paused).toBe(true);
  });

  it("chunks sendBatch into requests of at most 50 items", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation((input, init) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url.includes("/downloads/clients")) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                clients: [
                  {
                    id: "qbit",
                    type: "qbittorrent",
                    name: "qBittorrent",
                    configured: true,
                    reachable: true,
                    categories: [],
                    default_category: null,
                    default_tags: [],
                    default_paused: false,
                    supports_categories: true,
                    supports_tags: true,
                    supports_paused: true,
                  },
                ],
                default_client_id: "qbit",
              }),
              { status: 200, headers: { "Content-Type": "application/json" } }
            )
          );
        }
        if (url.includes("/downloads/send")) {
          const body = JSON.parse(String(init?.body));
          const count = body.items.length;
          return Promise.resolve(
            new Response(
              JSON.stringify({
                client_id: "qbit",
                queued: count,
                failed: 0,
                results: body.items.map(
                  (item: { id?: string; title?: string }, index: number) => ({
                    index,
                    id: item.id ?? null,
                    title: item.title ?? null,
                    status: "queued",
                    error: null,
                  })
                ),
              }),
              { status: 200, headers: { "Content-Type": "application/json" } }
            )
          );
        }
        return Promise.resolve(new Response("{}", { status: 404 }));
      });

    const { result } = renderHook(() => useDownloadClients());
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    const items: JackettSearchResult[] = Array.from({ length: 65 }, (_, i) => ({
      ...sampleResult,
      Title: `Release ${i + 1}`,
      InfoHash: String(i + 1).padStart(40, "0"),
    }));

    await act(async () => {
      const batchRes = await result.current.sendBatch(items);
      expect(batchRes?.queued).toBe(65);
      expect(batchRes?.failed).toBe(0);
      expect(batchRes?.results).toHaveLength(65);
      expect(batchRes?.results[50]?.index).toBe(50);
    });

    const sendCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes("/downloads/send")
    );
    expect(sendCalls).toHaveLength(2);
    expect(JSON.parse(String(sendCalls[0]?.[1]?.body)).items).toHaveLength(50);
    expect(JSON.parse(String(sendCalls[1]?.[1]?.body)).items).toHaveLength(15);
  });

  it("prevents concurrent sendBatch calls and exposes batchSending state", async () => {
    let resolveSend: ((res: Response) => void) | null = null;
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation((input) => {
        const url = typeof input === "string" ? input : input.toString();
        if (url.includes("/downloads/clients")) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                clients: [
                  {
                    id: "qbit",
                    type: "qbittorrent",
                    name: "qBittorrent",
                    configured: true,
                    reachable: true,
                    categories: [],
                    default_category: null,
                    default_tags: [],
                    default_paused: false,
                    supports_categories: true,
                    supports_tags: true,
                    supports_paused: true,
                  },
                ],
                default_client_id: "qbit",
              }),
              { status: 200, headers: { "Content-Type": "application/json" } }
            )
          );
        }
        if (url.includes("/downloads/send")) {
          return new Promise<Response>((resolve) => {
            resolveSend = resolve;
          });
        }
        return Promise.resolve(new Response("{}", { status: 404 }));
      });

    const { result } = renderHook(() => useDownloadClients());
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.batchSending).toBe(false);

    let firstPromise!: Promise<unknown>;
    let secondResult: unknown = "unset";
    act(() => {
      firstPromise = result.current.sendBatch([sampleResult]);
    });
    expect(result.current.batchSending).toBe(true);

    // Second concurrent call is synchronously ignored
    await act(async () => {
      secondResult = await result.current.sendBatch([sampleResult]);
    });
    expect(secondResult).toBeNull();

    const sendCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).includes("/downloads/send")
    );
    expect(sendCalls).toHaveLength(1);

    await act(async () => {
      resolveSend?.(
        new Response(
          JSON.stringify({
            client_id: "qbit",
            queued: 1,
            failed: 0,
            results: [
              {
                index: 0,
                id: sampleResult.InfoHash,
                title: sampleResult.Title,
                status: "queued",
                error: null,
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );
      await firstPromise;
    });

    expect(result.current.batchSending).toBe(false);
  });

  it("surfaces 503 discovery error, recovers on refreshClients, and preserves last-known-good clients on subsequent 502", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response("Service Unavailable", { status: 503 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            clients: [
              {
                id: "qbit",
                type: "qbittorrent",
                name: "qBittorrent",
                configured: true,
                reachable: true,
                categories: [],
                default_category: null,
                default_tags: [],
                default_paused: false,
                supports_categories: true,
                supports_tags: true,
                supports_paused: true,
              },
            ],
            default_client_id: "qbit",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(new Response("Bad Gateway", { status: 502 }));

    const { result } = renderHook(() => useDownloadClients());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });
    expect(result.current.status).toBe("error");
    expect(result.current.error).toBeTruthy();
    expect(result.current.hasRemoteClient).toBe(false);

    let recovered = false;
    await act(async () => {
      recovered = await result.current.refreshClients();
    });
    expect(recovered).toBe(true);
    expect(result.current.status).toBe("ready");
    expect(result.current.error).toBeNull();
    expect(result.current.hasRemoteClient).toBe(true);
    expect(result.current.clients).toHaveLength(1);

    // Subsequent 502 preserves last-known-good clients and returns false
    let refreshOk = true;
    await act(async () => {
      refreshOk = await result.current.refreshClients();
    });
    expect(refreshOk).toBe(false);
    expect(result.current.status).toBe("error");
    expect(result.current.error).toBeTruthy();
    expect(result.current.clients).toHaveLength(1);
    expect(result.current.hasRemoteClient).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(3);
  });

  it("handles tags payload for untouched defaults, explicit clear, custom tags, and supports_tags: false", async () => {
    const sentPayloads: Array<Record<string, unknown>> = [];

    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/downloads/clients")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              clients: [
                {
                  id: "qbit",
                  type: "qbittorrent",
                  name: "qBittorrent",
                  configured: true,
                  reachable: true,
                  categories: ["movies"],
                  default_category: "movies",
                  default_tags: ["jackett", "auto"],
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
                  reachable: true,
                  categories: [],
                  default_category: null,
                  default_tags: ["ignored-default"],
                  default_paused: false,
                  supports_categories: false,
                  supports_tags: false,
                  supports_paused: true,
                },
              ],
              default_client_id: "qbit",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          )
        );
      }
      if (url.includes("/downloads/send")) {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        sentPayloads.push(body);
        return Promise.resolve(
          new Response(
            JSON.stringify({
              client_id: String(body.client_id ?? "qbit"),
              queued: 1,
              failed: 0,
              results: [
                {
                  index: 0,
                  id: sampleResult.InfoHash,
                  title: sampleResult.Title,
                  status: "queued",
                  error: null,
                },
              ],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          )
        );
      }
      return Promise.resolve(new Response("{}", { status: 404 }));
    });

    const { result } = renderHook(() => useDownloadClients());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // 1. Untouched defaults (prefs.tags === null): UI reflects client defaults,
    //    but payload omits `tags` so the backend inherits its configured defaults.
    expect(result.current.tags).toEqual(["jackett", "auto"]);
    await act(async () => {
      await result.current.sendSingle(sampleResult);
    });
    expect(sentPayloads[0]).not.toHaveProperty("tags");

    // 2. Explicit tag clear (setTags([])): sends explicit `tags: []` instead of
    //    omitting `tags` and silently restoring backend defaults.
    act(() => {
      result.current.setTags([]);
    });
    expect(result.current.tags).toEqual([]);
    await act(async () => {
      await result.current.sendSingle(sampleResult);
    });
    expect(sentPayloads[1]?.tags).toEqual([]);

    // 3. Custom tags: sends normalized explicit tag array.
    act(() => {
      result.current.setTags([" 4k ", "hdr", "4k", ""]);
    });
    expect(result.current.tags).toEqual(["4k", "hdr"]);
    await act(async () => {
      await result.current.sendSingle(sampleResult);
    });
    expect(sentPayloads[2]?.tags).toEqual(["4k", "hdr"]);

    // 4. Client with supports_tags: false omits `tags` even when tags are set or cleared.
    act(() => {
      result.current.setSelectedClientId("trans");
    });
    act(() => {
      result.current.setTags(["custom"]);
    });
    await act(async () => {
      await result.current.sendSingle(sampleResult);
    });
    expect(sentPayloads[3]).not.toHaveProperty("tags");

    act(() => {
      result.current.setTags([]);
    });
    await act(async () => {
      await result.current.sendSingle(sampleResult);
    });
    expect(sentPayloads[4]).not.toHaveProperty("tags");
  });

  it("persists chunk-1 sentKeys, calls onAfterSend, and returns partial response when chunk 2 fails in a 65-item batch", async () => {
    const onAfterSend = vi.fn();
    let sendCallCount = 0;

    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/downloads/clients")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              clients: [
                {
                  id: "qbit",
                  type: "qbittorrent",
                  name: "qBittorrent",
                  configured: true,
                  reachable: true,
                  categories: [],
                  default_category: null,
                  default_tags: [],
                  default_paused: false,
                  supports_categories: true,
                  supports_tags: true,
                  supports_paused: true,
                },
              ],
              default_client_id: "qbit",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          )
        );
      }
      if (url.includes("/downloads/send")) {
        sendCallCount += 1;
        if (sendCallCount === 1) {
          const parsed = JSON.parse(String(init?.body)) as {
            items: Array<{ id?: string; title?: string }>;
          };
          return Promise.resolve(
            new Response(
              JSON.stringify({
                client_id: "qbit",
                queued: parsed.items.length,
                duplicates: 0,
                failed: 0,
                results: parsed.items.map((item, idx) => ({
                  index: idx,
                  id: item.id,
                  title: item.title,
                  status: "queued",
                  error: null,
                })),
              }),
              { status: 200, headers: { "Content-Type": "application/json" } }
            )
          );
        }
        return Promise.reject(new Error("Gateway timeout"));
      }
      return Promise.resolve(new Response("{}", { status: 404 }));
    });

    const items65: JackettSearchResult[] = Array.from(
      { length: 65 },
      (_, i) => ({
        ...sampleResult,
        Title: `Batch.Item.${i}`,
        InfoHash: `hash-${String(i).padStart(3, "0")}`,
        MagnetUri: `magnet:?xt=urn:btih:${String(i).padStart(40, "0")}`,
      })
    );

    const { result } = renderHook(() => useDownloadClients({ onAfterSend }));
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    let batchRes: Awaited<ReturnType<typeof result.current.sendBatch>> = null;
    await act(async () => {
      batchRes = await result.current.sendBatch(items65);
    });

    expect(batchRes).not.toBeNull();
    expect(batchRes!.queued).toBe(50);
    expect(batchRes!.failed).toBe(15);
    expect(batchRes!.results).toHaveLength(65);
    expect(batchRes!.results[0]?.status).toBe("queued");
    expect(batchRes!.results[49]?.status).toBe("queued");
    expect(batchRes!.results[50]?.status).toBe("failed");
    expect(batchRes!.results[50]?.index).toBe(50);
    expect(batchRes!.results[64]?.status).toBe("failed");
    expect(batchRes!.results[64]?.error).toContain("Gateway timeout");

    // Chunk 1 keys persisted; chunk 2 keys not marked sent
    expect(result.current.sentKeys.size).toBe(50);
    expect(result.current.sentKeys.has("hash-000")).toBe(true);
    expect(result.current.sentKeys.has("hash-049")).toBe(true);
    expect(result.current.sentKeys.has("hash-050")).toBe(false);
    expect(onAfterSend).toHaveBeenCalledTimes(1);
  });

  it("returns null without calling onAfterSend when the first chunk fails", async () => {
    const onAfterSend = vi.fn();

    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.includes("/downloads/clients")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              clients: [
                {
                  id: "qbit",
                  type: "qbittorrent",
                  name: "qBittorrent",
                  configured: true,
                  reachable: true,
                  categories: [],
                  default_category: null,
                  default_tags: [],
                  default_paused: false,
                  supports_categories: true,
                  supports_tags: true,
                  supports_paused: true,
                },
              ],
              default_client_id: "qbit",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          )
        );
      }
      if (url.includes("/downloads/send")) {
        return Promise.reject(new Error("Connection refused"));
      }
      return Promise.resolve(new Response("{}", { status: 404 }));
    });

    const { result } = renderHook(() => useDownloadClients({ onAfterSend }));
    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    let batchRes: Awaited<ReturnType<typeof result.current.sendBatch>> = null;
    await act(async () => {
      batchRes = await result.current.sendBatch([sampleResult]);
    });

    expect(batchRes).toBeNull();
    expect(result.current.sentKeys.size).toBe(0);
    expect(onAfterSend).not.toHaveBeenCalled();
  });
});
