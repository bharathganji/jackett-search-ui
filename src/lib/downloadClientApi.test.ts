import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildProxiedTorrentUrl,
  fetchDownloadClients,
  fetchDownloadTorrents,
  performDownloadTorrentAction,
  sendToDownloadClient,
} from "./downloadClientApi";
import { ApiHttpError } from "./fetchWithTimeout";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function mockJsonResponse(
  body: unknown,
  init: { status?: number; ok?: boolean; headers?: Record<string, string> } = {}
): Response {
  const status = init.status ?? 200;
  const ok = init.ok ?? (status >= 200 && status < 300);
  return {
    ok,
    status,
    statusText: ok ? "OK" : "Error",
    headers: new Headers(init.headers),
    json: vi.fn().mockResolvedValue(body),
    text: vi.fn().mockResolvedValue(JSON.stringify(body)),
  } as unknown as Response;
}

describe("downloadClientApi", () => {
  describe("performDownloadTorrentAction", () => {
    it("serializes POST payload and returns parsed action response", async () => {
      const responsePayload = {
        client_id: "qbt-1",
        action: "pause" as const,
        hashes: ["abc123"],
        success: true,
      };
      const fetchMock = vi
        .fn()
        .mockResolvedValue(mockJsonResponse(responsePayload));
      vi.stubGlobal("fetch", fetchMock);

      const result = await performDownloadTorrentAction({
        client_id: "qbt-1",
        hashes: ["abc123"],
        action: "pause",
      });

      expect(result).toEqual(responsePayload);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toMatch(/\/downloads\/torrents\/action$/);
      expect(init.method).toBe("POST");
      expect(JSON.parse(String(init.body))).toEqual({
        client_id: "qbt-1",
        hashes: ["abc123"],
        action: "pause",
      });
    });

    it("throws ApiHttpError with status and message on non-OK responses", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValue(
          mockJsonResponse({ detail: "Client offline" }, { status: 503 })
        );
      vi.stubGlobal("fetch", fetchMock);

      await expect(
        performDownloadTorrentAction({
          hashes: ["abc123"],
          action: "recheck",
        })
      ).rejects.toSatisfy(
        (err: unknown) =>
          err instanceof ApiHttpError &&
          err.status === 503 &&
          err.message.includes("Client offline")
      );
    });

    it("propagates abort errors when caller signal is aborted", async () => {
      const controller = new AbortController();
      const abortErr = Object.assign(new Error("Aborted"), {
        name: "AbortError",
      });
      const fetchMock = vi.fn().mockRejectedValue(abortErr);
      vi.stubGlobal("fetch", fetchMock);
      controller.abort();

      await expect(
        performDownloadTorrentAction(
          { hashes: ["abc123"], action: "resume" },
          controller.signal
        )
      ).rejects.toThrow(/aborted/i);
    });
  });

  describe("fetchDownloadClients", () => {
    it("returns unconfigured on 404/501 and error on non-OK or malformed JSON", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(mockJsonResponse({}, { status: 501 }))
      );
      expect(await fetchDownloadClients()).toEqual({
        status: "unconfigured",
        clients: [],
        default_client_id: null,
      });

      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValue(
            mockJsonResponse({ detail: "Bad gateway" }, { status: 502 })
          )
      );
      expect(await fetchDownloadClients()).toMatchObject({
        status: "error",
        httpStatus: 502,
        error: "Bad gateway",
      });

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          headers: new Headers(),
          json: vi.fn().mockRejectedValue(new SyntaxError("Unexpected token")),
        })
      );
      expect(await fetchDownloadClients()).toMatchObject({
        status: "error",
        error: "Invalid JSON response from download clients endpoint",
      });

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(mockJsonResponse(["not-an-object"]))
      );
      expect(await fetchDownloadClients()).toMatchObject({
        status: "error",
        error: "Invalid response payload from download clients endpoint",
      });
    });

    it("normalizes valid configured clients and resolves default_client fallback", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue(
          mockJsonResponse({
            default_client: "qbt-main",
            clients: [
              {
                id: "qbt-main",
                name: "qBittorrent",
                type: "qbittorrent",
                configured: true,
                reachable: true,
              },
              {
                id: "tx-disabled",
                name: "Transmission",
                type: "transmission",
                configured: false,
                reachable: false,
              },
            ],
          })
        )
      );

      const res = await fetchDownloadClients();
      expect(res.status).toBe("ok");
      if (res.status === "ok") {
        expect(res.default_client_id).toBe("qbt-main");
        expect(res.clients).toHaveLength(1);
        expect(res.clients[0]?.id).toBe("qbt-main");
      }
    });

    it("rethrows caller aborts and wraps generic network failures", async () => {
      const controller = new AbortController();
      const abortErr = Object.assign(new Error("User aborted"), {
        name: "AbortError",
      });
      controller.abort();
      vi.stubGlobal("fetch", vi.fn().mockRejectedValue(abortErr));
      await expect(fetchDownloadClients(controller.signal)).rejects.toThrow(
        /aborted/i
      );

      vi.stubGlobal(
        "fetch",
        vi.fn().mockRejectedValue(new Error("Network down"))
      );
      expect(await fetchDownloadClients()).toMatchObject({
        status: "error",
        error: "Network down",
      });
    });
  });

  describe("fetchDownloadTorrents", () => {
    it("handles 304 Not Modified with ETag and normalizes torrent responses", async () => {
      const fetchMock = vi
        .fn()
        .mockResolvedValueOnce(
          mockJsonResponse({}, { status: 304, headers: { ETag: '"v2"' } })
        )
        .mockResolvedValueOnce(
          mockJsonResponse(
            {
              client_id: "qbt-1",
              torrents: [
                {
                  info_hash: "h1",
                  name: "Torrent 1",
                  state: "downloading",
                  progress: 0.5,
                  size: 1000,
                },
                null,
              ],
              free_space_bytes: 5000,
              download_speed: 100,
              upload_speed: 50,
              alt_speed_enabled: true,
            },
            { status: 200, headers: { ETag: '"v3"' } }
          )
        );
      vi.stubGlobal("fetch", fetchMock);

      const notMod = await fetchDownloadTorrents("qbt-1", undefined, '"v1"');
      expect(notMod).toEqual({
        notModified: true,
        client_id: "qbt-1",
        etag: '"v2"',
      });

      const okRes = await fetchDownloadTorrents("qbt-1");
      expect(okRes.notModified).toBe(false);
      if (!okRes.notModified) {
        expect(okRes.etag).toBe('"v3"');
        expect(okRes.torrents).toHaveLength(1);
        expect(okRes.alt_speed_enabled).toBe(true);
      }
    });

    it("throws ApiHttpError on non-OK and returns empty torrents on non-object payload", async () => {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValueOnce(
            mockJsonResponse({ detail: "Forbidden" }, { status: 403 })
          )
          .mockResolvedValueOnce(mockJsonResponse(null))
      );

      await expect(fetchDownloadTorrents("qbt-1")).rejects.toBeInstanceOf(
        ApiHttpError
      );

      const fallback = await fetchDownloadTorrents("qbt-1");
      expect(fallback).toEqual({
        notModified: false,
        client_id: "qbt-1",
        torrents: [],
        etag: null,
      });
    });
  });

  describe("sendToDownloadClient & buildProxiedTorrentUrl", () => {
    it("posts send payload and throws ApiHttpError on failure", async () => {
      vi.stubGlobal(
        "fetch",
        vi
          .fn()
          .mockResolvedValueOnce(
            mockJsonResponse({
              client_id: "qbt-1",
              queued: 1,
              failed: 0,
              results: [],
            })
          )
          .mockResolvedValueOnce(
            mockJsonResponse({ detail: "Queue full" }, { status: 429 })
          )
      );

      const ok = await sendToDownloadClient({
        client_id: "qbt-1",
        items: [{ title: "Test", magnet_uri: "magnet:?xt=urn:btih:1234" }],
      });
      expect(ok.queued).toBe(1);

      await expect(sendToDownloadClient({ items: [] })).rejects.toBeInstanceOf(
        ApiHttpError
      );
    });

    it("builds proxied torrent URL with optional trimmed filename", () => {
      const withoutName = buildProxiedTorrentUrl(
        "https://example.com/a.torrent"
      );
      expect(withoutName).toContain(
        "/downloads/torrent?url=https%3A%2F%2Fexample.com%2Fa.torrent"
      );
      expect(withoutName).not.toContain("filename=");

      const withName = buildProxiedTorrentUrl(
        "https://example.com/a.torrent",
        "  My Release.torrent  "
      );
      expect(withName).toContain("filename=My+Release.torrent");
    });
  });
});
