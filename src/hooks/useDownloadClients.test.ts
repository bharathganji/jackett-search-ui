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
                    name: "qBittorrent",
                    type: "qbittorrent",
                    categories: ["movies", "tv"],
                    supports_paused: true,
                  },
                  {
                    id: "trans",
                    name: "Transmission",
                    type: "transmission",
                    categories: [],
                    supports_paused: true,
                  },
                ],
                default_client: "qbit",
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
                results: [{ index: 0, status: "queued" }],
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

    await act(async () => {
      const batchRes = await result.current.sendBatch([sampleResult]);
      expect(batchRes?.queued).toBe(1);
    });
  });
});
