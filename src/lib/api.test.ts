import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildProxiedTorrentUrl,
  fetchDownloadClients,
  fetchDownloadTorrents,
  getApiBaseUrl,
  getApiHeaders,
  parseApiError,
  sendToDownloadClient,
} from "./api";

describe("api helpers", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  describe("getApiBaseUrl", () => {
    it("defaults to /api when VITE_JACKETT_API_URL is unset or blank", () => {
      vi.stubEnv("VITE_JACKETT_API_URL", "");
      expect(getApiBaseUrl()).toBe("/api");

      vi.stubEnv("VITE_JACKETT_API_URL", "   ");
      expect(getApiBaseUrl()).toBe("/api");
    });

    it("trims whitespace and strips trailing slashes from VITE_JACKETT_API_URL", () => {
      vi.stubEnv("VITE_JACKETT_API_URL", "  https://api.example.com/// ");
      expect(getApiBaseUrl()).toBe("https://api.example.com");
    });
  });

  describe("getApiHeaders", () => {
    it("returns a shallow copy of extraHeaders without injecting auth headers", () => {
      const extra = { Accept: "application/json" };
      const headers = getApiHeaders(extra);
      expect(headers).toEqual({ Accept: "application/json" });
      expect(headers).not.toBe(extra);
      expect(getApiHeaders()).toEqual({});
    });
  });

  describe("parseApiError", () => {
    it("formats 401 and 403 responses with and without FastAPI detail", async () => {
      const r401WithDetail = new Response(
        JSON.stringify({ detail: "Token expired" }),
        { status: 401 }
      );
      expect(await parseApiError(r401WithDetail)).toBe(
        "Authentication failed (401): Token expired"
      );

      const r401Empty = new Response("", { status: 401 });
      expect(await parseApiError(r401Empty)).toContain(
        "Authentication failed (401)"
      );

      const r403WithDetail = new Response(
        JSON.stringify({ detail: "Forbidden scope" }),
        { status: 403 }
      );
      expect(await parseApiError(r403WithDetail)).toBe(
        "Access denied (403): Forbidden scope"
      );

      const r403Empty = new Response("", { status: 403 });
      expect(await parseApiError(r403Empty)).toContain("Access denied (403)");
    });

    it("formats 503 responses with actionable proxy/auth setup guidance", async () => {
      const r503Empty = new Response("", { status: 503 });
      expect(await parseApiError(r503Empty)).toContain(
        "Backend authentication or API proxy is not configured"
      );

      const r503Detail = new Response(
        JSON.stringify({ detail: "Upstream proxy misconfigured" }),
        { status: 503 }
      );
      expect(await parseApiError(r503Detail)).toBe(
        "Service unavailable (503): Upstream proxy misconfigured"
      );
    });

    it("handles FastAPI array validation details, message field, plain text, and empty body", async () => {
      const rArray = new Response(
        JSON.stringify({
          detail: [{ msg: "query required" }, "extra issue", { other: 1 }],
        }),
        { status: 422 }
      );
      expect(await parseApiError(rArray)).toBe("query required; extra issue");

      const rMessage = new Response(
        JSON.stringify({ message: "Custom backend error" }),
        { status: 500 }
      );
      expect(await parseApiError(rMessage)).toBe("Custom backend error");

      const rPlain = new Response("Bad Gateway", { status: 502 });
      expect(await parseApiError(rPlain)).toBe("Bad Gateway");

      const rEmpty = new Response("", { status: 500 });
      expect(await parseApiError(rEmpty)).toBe("HTTP error! status: 500");

      const rHtml = new Response(
        "<!DOCTYPE html><html><head><title>502 Bad Gateway</title></head><body><h1>502</h1></body></html>",
        { status: 502, headers: { "Content-Type": "text/html" } }
      );
      expect(await parseApiError(rHtml)).toBe(
        "Bad gateway (502): Upstream API service is unreachable"
      );

      const longText = "E".repeat(250);
      const rLong = new Response(longText, { status: 500 });
      const parsedLong = await parseApiError(rLong);
      expect(parsedLong.length).toBeLessThanOrEqual(201);
      expect(parsedLong.endsWith("…")).toBe(true);
    });
  });

  describe("download client helpers", () => {
    it("parses GET /downloads/clients with exact Wave 4 schema and filters unconfigured clients", async () => {
      vi.stubEnv("VITE_JACKETT_API_URL", "");
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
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
                id: "disabled-trans",
                type: "transmission",
                name: "Disabled Transmission",
                configured: false,
                reachable: false,
                categories: [],
                default_category: null,
                default_tags: [],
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

      const res = await fetchDownloadClients();
      expect(res.default_client_id).toBe("qbit");
      expect(res.clients).toHaveLength(1);
      expect(res.clients[0]).toEqual({
        id: "qbit",
        type: "qbittorrent",
        name: "qBittorrent",
        configured: true,
        reachable: true,
        categories: ["movies", "tv"],
        category_save_paths: {},
        available_tags: [],
        default_category: "movies",
        default_tags: ["jackett"],
        default_save_path: null,
        default_paused: false,
        supports_categories: true,
        supports_tags: true,
        supports_paused: true,
        supports_save_path: false,
      });
    });

    it("falls back to legacy default_client and filters enabled === false clients", async () => {
      vi.stubEnv("VITE_JACKETT_API_URL", "");
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            clients: [
              {
                id: "qbit",
                type: "qbittorrent",
                name: "qBittorrent",
                enabled: false,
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
            default_client: "trans",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

      const res = await fetchDownloadClients();
      expect(res.default_client_id).toBe("trans");
      expect(res.clients).toHaveLength(1);
      expect(res.clients[0]?.id).toBe("trans");
      expect(res.clients[0]?.reachable).toBe(false);
    });

    it("degrades gracefully when GET /downloads/clients returns 404 or 501", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response("Not Found", { status: 404 })
      );
      expect(await fetchDownloadClients()).toEqual({
        status: "unconfigured",
        clients: [],
        default_client_id: null,
      });

      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response("Not Implemented", { status: 501 })
      );
      expect(await fetchDownloadClients()).toEqual({
        status: "unconfigured",
        clients: [],
        default_client_id: null,
      });
    });

    it("returns status: error for 5xx, malformed JSON, and network errors, and rethrows AbortError", async () => {
      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response("Bad Gateway", { status: 502 })
      );
      const err502 = await fetchDownloadClients();
      expect(err502.status).toBe("error");
      if (err502.status === "error") {
        expect(err502.httpStatus).toBe(502);
        expect(err502.error).toBe("Bad Gateway");
      }

      vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response("not-json", {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      );
      const errJson = await fetchDownloadClients();
      expect(errJson.status).toBe("error");

      vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(
        new TypeError("Failed to fetch")
      );
      const errNet = await fetchDownloadClients();
      expect(errNet.status).toBe("error");

      vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(
        new DOMException("Aborted", "AbortError")
      );
      await expect(fetchDownloadClients()).rejects.toThrow("Aborted");
    });

    it("posts to /downloads/send and returns typed per-item results", async () => {
      vi.stubEnv("VITE_JACKETT_API_URL", "");
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            client_id: "qbit",
            queued: 1,
            failed: 1,
            results: [
              {
                index: 0,
                id: "item-1",
                title: "Ubuntu 24.04",
                status: "queued",
                error: null,
              },
              {
                index: 1,
                id: "item-2",
                title: "Broken Release",
                status: "failed",
                error: "Invalid magnet URI",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

      const result = await sendToDownloadClient({
        client_id: "qbit",
        category: "linux",
        tags: ["iso"],
        paused: false,
        items: [
          {
            id: "item-1",
            title: "Ubuntu 24.04",
            magnet_uri: "magnet:?xt=urn:btih:1234",
          },
          {
            id: "item-2",
            title: "Broken Release",
            download_url: "https://tracker.example/broken.torrent",
          },
        ],
      });

      expect(fetchSpy).toHaveBeenCalledWith(
        "/api/downloads/send",
        expect.objectContaining({ method: "POST" })
      );
      expect(result.queued).toBe(1);
      expect(result.failed).toBe(1);
      expect(result.results[1]?.status).toBe("failed");
      expect(result.results[1]?.error).toBe("Invalid magnet URI");
    });

    it("builds proxied torrent URLs with url and filename query parameters", () => {
      vi.stubEnv("VITE_JACKETT_API_URL", "");
      expect(
        buildProxiedTorrentUrl(
          "https://jackett.example/dl/1.torrent",
          "Ubuntu 24.04 LTS"
        )
      ).toBe(
        "/api/downloads/torrent?url=https%3A%2F%2Fjackett.example%2Fdl%2F1.torrent&filename=Ubuntu+24.04+LTS"
      );

      expect(
        buildProxiedTorrentUrl("https://jackett.example/dl/1.torrent")
      ).toBe(
        "/api/downloads/torrent?url=https%3A%2F%2Fjackett.example%2Fdl%2F1.torrent"
      );
    });

    it("sends If-None-Match on fetchDownloadTorrents, returns ETag on 200, and handles 304 without parsing JSON", async () => {
      vi.stubEnv("VITE_JACKETT_API_URL", "");
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            client_id: "qbit",
            torrents: [
              {
                info_hash: "abc123",
                name: "Ubuntu 24.04",
                state: "downloading",
                progress: 0.5,
                size: 1024,
                download_speed: 500,
                upload_speed: 0,
                eta: 60,
                category: "linux",
                tags: [],
                save_path: "/downloads",
              },
            ],
            free_space_bytes: 5000,
            download_speed: 500,
            upload_speed: 0,
            alt_speed_enabled: false,
          }),
          {
            status: 200,
            headers: {
              "Content-Type": "application/json",
              ETag: '"rev-1"',
            },
          }
        )
      );

      const first = await fetchDownloadTorrents("qbit");
      expect(first.notModified).toBe(false);
      if (!first.notModified) {
        expect(first.etag).toBe('"rev-1"');
        expect(first.torrents).toHaveLength(1);
      }
      const firstInit = fetchSpy.mock.calls[0]?.[1];
      expect(firstInit?.headers).not.toHaveProperty("If-None-Match");

      const jsonSpy = vi.fn(() => {
        throw new Error("should not parse JSON on 304");
      });
      const notModifiedResponse = new Response(null, {
        status: 304,
        headers: { ETag: '"rev-1"' },
      });
      Object.defineProperty(notModifiedResponse, "json", { value: jsonSpy });
      fetchSpy.mockResolvedValueOnce(notModifiedResponse);

      const second = await fetchDownloadTorrents("qbit", undefined, '"rev-1"');
      expect(second).toEqual({
        notModified: true,
        client_id: "qbit",
        etag: '"rev-1"',
      });
      expect(jsonSpy).not.toHaveBeenCalled();
      expect(fetchSpy.mock.calls[1]?.[1]?.headers).toEqual(
        expect.objectContaining({
          Accept: "application/json",
          "If-None-Match": '"rev-1"',
        })
      );
    });
  });
});
