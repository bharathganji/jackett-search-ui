import { afterEach, describe, expect, it, vi } from "vitest";

import { onRequest } from "../../functions/api/[[path]]";

describe("Cloudflare Pages Function API proxy (functions/api/[[path]].ts)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fails closed with HTTP 503 when JACKETT_API_URL or APP_AUTH_TOKEN is missing", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const missingTokenRes = await onRequest({
      request: new Request("https://ui.example.com/api/indexers"),
      env: { JACKETT_API_URL: "https://backend.example.com" },
      params: { path: ["indexers"] },
    });
    expect(missingTokenRes.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();

    const missingUrlRes = await onRequest({
      request: new Request("https://ui.example.com/api/indexers"),
      env: { APP_AUTH_TOKEN: "server-secret" },
      params: { path: ["indexers"] },
    });
    expect(missingUrlRes.status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects unknown paths and path traversal with 404 and disallowed methods with 405", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const env = {
      JACKETT_API_URL: "https://backend.example.com",
      APP_AUTH_TOKEN: "server-secret",
    };

    const unknownPath = await onRequest({
      request: new Request("https://ui.example.com/api/admin/secrets"),
      env,
      params: { path: ["admin", "secrets"] },
    });
    expect(unknownPath.status).toBe(404);

    const traversal = await onRequest({
      request: new Request("https://ui.example.com/api/search/.."),
      env,
      params: { path: ["search", ".."] },
    });
    expect(traversal.status).toBe(404);

    const wrongMethod = await onRequest({
      request: new Request("https://ui.example.com/api/indexers", {
        method: "POST",
      }),
      env,
      params: { path: ["indexers"] },
    });
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get("Allow")).toBe("GET");

    const getMultiple = await onRequest({
      request: new Request("https://ui.example.com/api/search/multiple", {
        method: "GET",
      }),
      env,
      params: { path: ["search", "multiple"] },
    });
    expect(getMultiple.status).toBe(405);
    expect(getMultiple.headers.get("Allow")).toBe("POST");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("proxies allowlisted GET /api/indexers with server-side Bearer auth", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ indexers: [], total: 0 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await onRequest({
      request: new Request("https://ui.example.com/api/indexers?refresh=true"),
      env: {
        JACKETT_API_URL: "https://backend.example.com/",
        APP_AUTH_TOKEN: "server-secret-token",
      },
      params: { path: ["indexers"] },
    });

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://backend.example.com/indexers?refresh=true");
    const headers = init.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer server-secret-token");
  });

  it("streams SSE responses for POST /api/search/multiple without buffering", async () => {
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode("event: search_complete\ndata: {}\n\n")
        );
        controller.close();
      },
    });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(body, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await onRequest({
      request: new Request(
        "https://ui.example.com/api/search/multiple?query=ubuntu",
        {
          method: "POST",
          headers: {
            Accept: "text/event-stream",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ indexer_ids: ["1337x", "yts"] }),
        }
      ),
      env: {
        JACKETT_API_URL: "https://backend.example.com",
        APP_AUTH_TOKEN: "server-secret-token",
      },
      params: { path: ["search", "multiple"] },
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("text/event-stream");
    expect(res.headers.get("Cache-Control")).toContain("no-cache");
    expect(await res.text()).toBe("event: search_complete\ndata: {}\n\n");
  });

  it("proxies allowlisted download client routes and forwards torrent download headers", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ clients: [], default_client_id: null }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            client_id: "qbit",
            queued: 1,
            failed: 0,
            results: [
              {
                index: 0,
                id: "item-1",
                title: "Ubuntu 24.04",
                status: "queued",
                error: null,
              },
            ],
          }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }
        )
      )
      .mockResolvedValueOnce(
        new Response("d8:announce10:http://a/ee", {
          status: 200,
          headers: {
            "Content-Type": "application/x-bittorrent",
            "Content-Disposition": 'attachment; filename="ubuntu.torrent"',
            "Content-Length": "24",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
          },
        })
      );
    vi.stubGlobal("fetch", fetchMock);

    const env = {
      JACKETT_API_URL: "https://backend.example.com",
      APP_AUTH_TOKEN: "server-secret-token",
    };

    const clientsRes = await onRequest({
      request: new Request("https://ui.example.com/api/downloads/clients"),
      env,
      params: { path: ["downloads", "clients"] },
    });
    expect(clientsRes.status).toBe(200);

    const sendRes = await onRequest({
      request: new Request("https://ui.example.com/api/downloads/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: "qbit",
          items: [
            {
              id: "item-1",
              title: "Ubuntu 24.04",
              magnet_uri: "magnet:?xt=urn:btih:1234",
            },
          ],
        }),
      }),
      env,
      params: { path: ["downloads", "send"] },
    });
    expect(sendRes.status).toBe(200);

    const torrentRes = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrent?url=https%3A%2F%2Ftracker.example%2F1.torrent&filename=ubuntu"
      ),
      env,
      params: { path: ["downloads", "torrent"] },
    });
    expect(torrentRes.status).toBe(200);
    expect(torrentRes.headers.get("Content-Type")).toBe(
      "application/x-bittorrent"
    );
    expect(torrentRes.headers.get("Content-Disposition")).toBe(
      'attachment; filename="ubuntu.torrent"'
    );
    expect(torrentRes.headers.get("Content-Length")).toBe("24");
    expect(torrentRes.headers.get("Cache-Control")).toBe("no-store");
    expect(torrentRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("enforces manual redirects (502 on 3xx), handles upstream fetch errors (502) and aborts (499), forwards Retry-After, and sets security headers", async () => {
    const env = {
      JACKETT_API_URL: "https://backend.example.com",
      APP_AUTH_TOKEN: "server-secret-token",
    };

    // 1. Upstream 302 redirect -> 502 without leaking Location
    const redirectFetch = vi.fn().mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { Location: "https://internal.local/secret" },
      })
    );
    vi.stubGlobal("fetch", redirectFetch);

    const redirectRes = await onRequest({
      request: new Request("https://ui.example.com/api/indexers"),
      env,
      params: { path: ["indexers"] },
    });
    expect(redirectRes.status).toBe(502);
    expect(redirectRes.headers.get("Location")).toBeNull();
    expect(redirectRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(redirectRes.headers.get("Cache-Control")).toBe("no-store");
    const [, init] = redirectFetch.mock.calls[0] as [string, RequestInit];
    expect(init.redirect).toBe("manual");

    // 2. Upstream network error -> 502 JSON
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValueOnce(new TypeError("Connection refused"))
    );
    const networkErrRes = await onRequest({
      request: new Request("https://ui.example.com/api/indexers"),
      env,
      params: { path: ["indexers"] },
    });
    expect(networkErrRes.status).toBe(502);
    expect(networkErrRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(await networkErrRes.json()).toEqual({
      detail: "API proxy could not reach upstream service",
    });

    // 3. Client abort -> 499 JSON
    const abortErr = new DOMException(
      "The operation was aborted",
      "AbortError"
    );
    vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(abortErr));
    const abortRes = await onRequest({
      request: new Request("https://ui.example.com/api/indexers"),
      env,
      params: { path: ["indexers"] },
    });
    expect(abortRes.status).toBe(499);
    expect(await abortRes.json()).toEqual({ detail: "Request cancelled" });

    // 4. Upstream 429 with Retry-After -> forwarded
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: "Rate limited" }), {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": "30",
          },
        })
      )
    );
    const rateLimitRes = await onRequest({
      request: new Request("https://ui.example.com/api/indexers"),
      env,
      params: { path: ["indexers"] },
    });
    expect(rateLimitRes.status).toBe(429);
    expect(rateLimitRes.headers.get("Retry-After")).toBe("30");
    expect(rateLimitRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("forwards 302 magnet: redirects on /api/downloads/torrent and rejects non-magnet 302 redirects", async () => {
    const env = {
      JACKETT_API_URL: "https://backend.example.com",
      APP_AUTH_TOKEN: "server-secret-token",
    };

    const magnetLocation =
      "magnet:?xt=urn:btih:0123456789abcdef0123456789abcdef01234567&dn=Ubuntu";
    const magnetFetch = vi.fn().mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { Location: magnetLocation },
      })
    );
    vi.stubGlobal("fetch", magnetFetch);

    const magnetRes = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrent?url=https%3A%2F%2Ftracker.example%2F1.torrent"
      ),
      env,
      params: { path: ["downloads", "torrent"] },
    });
    expect(magnetRes.status).toBe(302);
    expect(magnetRes.headers.get("Location")).toBe(magnetLocation);
    expect(magnetRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(magnetRes.headers.get("X-Frame-Options")).toBe("DENY");
    expect(magnetRes.headers.get("Referrer-Policy")).toBe("no-referrer");
    expect(magnetRes.headers.get("Cache-Control")).toBe("no-store");

    // Non-magnet http(s):// 302 on /api/downloads/torrent must still be rejected with 502
    const httpRedirectFetch = vi.fn().mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { Location: "https://evil.example.com/phish.torrent" },
      })
    );
    vi.stubGlobal("fetch", httpRedirectFetch);

    const httpRedirectRes = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrent?url=https%3A%2F%2Ftracker.example%2F1.torrent"
      ),
      env,
      params: { path: ["downloads", "torrent"] },
    });
    expect(httpRedirectRes.status).toBe(502);
    expect(httpRedirectRes.headers.get("Location")).toBeNull();
    expect(httpRedirectRes.headers.get("X-Content-Type-Options")).toBe(
      "nosniff"
    );
    expect(await httpRedirectRes.json()).toEqual({
      detail: "Upstream API returned an unexpected redirect",
    });

    // Magnet 302 on non-torrent routes must also still be rejected with 502
    const otherRouteFetch = vi.fn().mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { Location: magnetLocation },
      })
    );
    vi.stubGlobal("fetch", otherRouteFetch);

    const otherRouteRes = await onRequest({
      request: new Request("https://ui.example.com/api/indexers"),
      env,
      params: { path: ["indexers"] },
    });
    expect(otherRouteRes.status).toBe(502);
    expect(otherRouteRes.headers.get("Location")).toBeNull();
  });

  it("proxies allowlisted GET /api/downloads/torrents and POST /api/downloads/torrents/action", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ client_id: "qbit", torrents: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      );
    vi.stubGlobal("fetch", fetchMock);
    const env = {
      JACKETT_API_URL: "https://backend.example.com",
      APP_AUTH_TOKEN: "server-secret",
    };

    const listRes = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents?client_id=qbit"
      ),
      env,
      params: { path: ["downloads", "torrents"] },
    });
    expect(listRes.status).toBe(200);
    expect(fetchMock.mock.calls[0]![0]).toBe(
      "https://backend.example.com/downloads/torrents?client_id=qbit"
    );

    const actionRes = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents/action",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            client_id: "qbit",
            info_hash: "abc",
            action: "pause",
          }),
        }
      ),
      env,
      params: { path: ["downloads", "torrents", "action"] },
    });
    expect(actionRes.status).toBe(200);
    expect(fetchMock.mock.calls[1]![0]).toBe(
      "https://backend.example.com/downloads/torrents/action"
    );

    // Wrong HTTP method on torrents/action returns 405
    const wrongMethod = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents/action",
        { method: "GET" }
      ),
      env,
      params: { path: ["downloads", "torrents", "action"] },
    });
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get("Allow")).toBe("POST");
  });
});
