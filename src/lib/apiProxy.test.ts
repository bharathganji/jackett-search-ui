import { afterEach, describe, expect, it, vi } from "vitest";

import { type ProxyEnv, onRequest } from "../../functions/api/[[path]]";

function makeEnv(overrides: Partial<ProxyEnv> = {}): ProxyEnv {
  return {
    JACKETT_API_URL: "https://backend.example.com",
    APP_AUTH_TOKEN: "server-secret-token",
    ...overrides,
  };
}

function createFetchMock(
  upstreamHandler: (
    url: string,
    init?: RequestInit
  ) => Promise<Response> | Response
) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.toString();
    return upstreamHandler(url, init);
  });
}

describe("Cloudflare Pages Function API proxy (functions/api/[[path]].ts)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fails closed with HTTP 503 when required env vars are missing", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const cases: ProxyEnv[] = [
      { JACKETT_API_URL: "https://backend.example.com" },
      { APP_AUTH_TOKEN: "server-secret" },
      { JACKETT_API_URL: "   ", APP_AUTH_TOKEN: "server-secret" },
      { JACKETT_API_URL: "https://backend.example.com", APP_AUTH_TOKEN: "   " },
      {},
    ];

    for (const env of cases) {
      const res = await onRequest({
        request: new Request("https://ui.example.com/api/indexers"),
        env,
        params: { path: ["indexers"] },
      });
      expect(res.status).toBe(503);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("works directly with only JACKETT_API_URL and APP_AUTH_TOKEN and never forwards caller auth or cookie headers upstream", async () => {
    const fetchMock = createFetchMock(
      () =>
        new Response(JSON.stringify({ clients: [], default_client_id: null }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await onRequest({
      request: new Request("https://ui.example.com/api/downloads/clients", {
        headers: {
          Cookie: "other=1; theme=dark",
          Authorization: "Bearer caller-supplied-token",
        },
      }),
      env: makeEnv(),
      params: { path: ["downloads", "clients"] },
    });

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer server-secret-token");
    expect(headers.get("Cookie")).toBeNull();
  });

  it("rejects cross-origin POST (403) and non-JSON Content-Type (415) across all three POST routes with zero upstream calls", async () => {
    const fetchMock = createFetchMock(() => {
      throw new Error("Upstream must not be called");
    });
    vi.stubGlobal("fetch", fetchMock);
    const env = makeEnv();

    const postRoutes = [
      {
        url: "https://ui.example.com/api/search/multiple",
        path: ["search", "multiple"],
      },
      {
        url: "https://ui.example.com/api/downloads/send",
        path: ["downloads", "send"],
      },
      {
        url: "https://ui.example.com/api/downloads/torrents/action",
        path: ["downloads", "torrents", "action"],
      },
    ];

    for (const route of postRoutes) {
      // Mismatched Origin -> 403
      const badOrigin = await onRequest({
        request: new Request(route.url, {
          method: "POST",
          headers: {
            Origin: "https://evil.example",
            "Sec-Fetch-Site": "cross-site",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({}),
        }),
        env,
        params: { path: route.path },
      });
      expect(badOrigin.status).toBe(403);

      // Missing Origin -> 403
      const missingOrigin = await onRequest({
        request: new Request(route.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({}),
        }),
        env,
        params: { path: route.path },
      });
      expect(missingOrigin.status).toBe(403);

      // Same Origin but Sec-Fetch-Site: cross-site -> 403
      const badFetchSite = await onRequest({
        request: new Request(route.url, {
          method: "POST",
          headers: {
            Origin: "https://ui.example.com",
            "Sec-Fetch-Site": "cross-site",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({}),
        }),
        env,
        params: { path: route.path },
      });
      expect(badFetchSite.status).toBe(403);

      // Same Origin + text/plain Content-Type -> 415
      const badContentType = await onRequest({
        request: new Request(route.url, {
          method: "POST",
          headers: {
            Origin: "https://ui.example.com",
            "Sec-Fetch-Site": "same-origin",
            "Content-Type": "text/plain",
          },
          body: "hello",
        }),
        env,
        params: { path: route.path },
      });
      expect(badContentType.status).toBe(415);
    }

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects unknown paths and path traversal with 404 and disallowed methods with 405", async () => {
    const fetchMock = createFetchMock(() => {
      throw new Error("Upstream must not be called");
    });
    vi.stubGlobal("fetch", fetchMock);
    const env = makeEnv();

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
    const fetchMock = createFetchMock(
      () =>
        new Response(JSON.stringify({ indexers: [], total: 0 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await onRequest({
      request: new Request("https://ui.example.com/api/indexers?refresh=true"),
      env: makeEnv({ JACKETT_API_URL: "https://backend.example.com/" }),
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
    const fetchMock = createFetchMock(
      () =>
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
            Origin: "https://ui.example.com",
            "Sec-Fetch-Site": "same-origin",
            Accept: "text/event-stream",
            "Content-Type": "application/json; charset=utf-8",
          },
          body: JSON.stringify({ indexer_ids: ["1337x", "yts"] }),
        }
      ),
      env: makeEnv(),
      params: { path: ["search", "multiple"] },
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("text/event-stream");
    expect(res.headers.get("Cache-Control")).toContain("no-cache");
    expect(await res.text()).toBe("event: search_complete\ndata: {}\n\n");
  });

  it("proxies allowlisted download client routes and forwards torrent download headers", async () => {
    let callIndex = 0;
    const responses = [
      new Response(JSON.stringify({ clients: [], default_client_id: null }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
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
      ),
      new Response("d8:announce10:http://a/ee", {
        status: 200,
        headers: {
          "Content-Type": "application/x-bittorrent",
          "Content-Disposition": 'attachment; filename="ubuntu.torrent"',
          "Content-Length": "24",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      }),
    ];
    const fetchMock = createFetchMock(() => responses[callIndex++]!);
    vi.stubGlobal("fetch", fetchMock);
    const env = makeEnv();

    const clientsRes = await onRequest({
      request: new Request("https://ui.example.com/api/downloads/clients"),
      env,
      params: { path: ["downloads", "clients"] },
    });
    expect(clientsRes.status).toBe(200);

    const sendRes = await onRequest({
      request: new Request("https://ui.example.com/api/downloads/send", {
        method: "POST",
        headers: {
          Origin: "https://ui.example.com",
          "Sec-Fetch-Site": "same-origin",
          "Content-Type": "application/json",
        },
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
    const env = makeEnv();

    // 1. Upstream 302 redirect -> 502 without leaking Location
    const redirectFetch = createFetchMock(
      () =>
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
    const upstreamCall = redirectFetch.mock.calls[0] as [string, RequestInit];
    expect(upstreamCall[1].redirect).toBe("manual");

    // 2. Upstream network error -> 502 JSON
    vi.stubGlobal(
      "fetch",
      createFetchMock(() => Promise.reject(new TypeError("Connection refused")))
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
    vi.stubGlobal(
      "fetch",
      createFetchMock(() => Promise.reject(abortErr))
    );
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
      createFetchMock(
        () =>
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
    const env = makeEnv();

    const magnetLocation =
      "magnet:?xt=urn:btih:0123456789abcdef0123456789abcdef01234567&dn=Ubuntu";
    vi.stubGlobal(
      "fetch",
      createFetchMock(
        () =>
          new Response(null, {
            status: 302,
            headers: { Location: magnetLocation },
          })
      )
    );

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
    vi.stubGlobal(
      "fetch",
      createFetchMock(
        () =>
          new Response(null, {
            status: 302,
            headers: { Location: "https://evil.example.com/phish.torrent" },
          })
      )
    );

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
    vi.stubGlobal(
      "fetch",
      createFetchMock(
        () =>
          new Response(null, {
            status: 302,
            headers: { Location: magnetLocation },
          })
      )
    );

    const otherRouteRes = await onRequest({
      request: new Request("https://ui.example.com/api/indexers"),
      env,
      params: { path: ["indexers"] },
    });
    expect(otherRouteRes.status).toBe(502);
    expect(otherRouteRes.headers.get("Location")).toBeNull();
  });

  it("proxies allowlisted GET /api/downloads/torrents and POST /api/downloads/torrents/action", async () => {
    let callIndex = 0;
    const responses = [
      new Response(JSON.stringify({ client_id: "qbit", torrents: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
      new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    ];
    const fetchMock = createFetchMock(() => responses[callIndex++]!);
    vi.stubGlobal("fetch", fetchMock);
    const env = makeEnv();

    const listRes = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents?client_id=qbit"
      ),
      env,
      params: { path: ["downloads", "torrents"] },
    });
    expect(listRes.status).toBe(200);

    const actionRes = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents/action",
        {
          method: "POST",
          headers: {
            Origin: "https://ui.example.com",
            "Sec-Fetch-Site": "same-origin",
            "Content-Type": "application/json",
          },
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

    expect(fetchMock.mock.calls[0]![0]).toBe(
      "https://backend.example.com/downloads/torrents?client_id=qbit"
    );
    expect(fetchMock.mock.calls[1]![0]).toBe(
      "https://backend.example.com/downloads/torrents/action"
    );

    // Wrong HTTP method on torrents/action returns 405
    const wrongMethod = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents/action",
        {
          method: "GET",
        }
      ),
      env,
      params: { path: ["downloads", "torrents", "action"] },
    });
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get("Allow")).toBe("POST");
  });

  it("forwards If-None-Match on GET, preserves ETag on 200 and 304, returns null body for 304, and rejects POST 304 and 3xx redirects", async () => {
    const env = makeEnv();
    const etag = '"torrents-v1"';

    // 1. 200 GET preserves ETag and forwards If-None-Match
    const fetch200 = createFetchMock(
      () =>
        new Response(JSON.stringify({ client_id: "qbit", torrents: [] }), {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            ETag: etag,
          },
        })
    );
    vi.stubGlobal("fetch", fetch200);

    const res200 = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents?client_id=qbit",
        {
          headers: { "If-None-Match": ' "old-etag" ' },
        }
      ),
      env,
      params: { path: ["downloads", "torrents"] },
    });
    expect(res200.status).toBe(200);
    expect(res200.headers.get("ETag")).toBe(etag);
    expect(res200.headers.get("Cache-Control")).toBe("no-store");
    expect(res200.headers.get("X-Content-Type-Options")).toBe("nosniff");
    const sentHeaders200 = fetch200.mock.calls[0]![1]?.headers as Headers;
    expect(sentHeaders200.get("If-None-Match")).toBe('"old-etag"');

    // 2. 304 GET returns null body (0 bytes), preserves ETag, security headers, and Cache-Control: no-store
    const fetch304 = createFetchMock(
      () =>
        new Response(null, {
          status: 304,
          headers: { ETag: etag },
        })
    );
    vi.stubGlobal("fetch", fetch304);

    const res304 = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents?client_id=qbit",
        {
          headers: { "If-None-Match": etag },
        }
      ),
      env,
      params: { path: ["downloads", "torrents"] },
    });
    expect(res304.status).toBe(304);
    expect(res304.body).toBeNull();
    expect(await res304.text()).toBe("");
    expect(res304.headers.get("ETag")).toBe(etag);
    expect(res304.headers.get("Cache-Control")).toBe("no-store");
    expect(res304.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res304.headers.get("X-Frame-Options")).toBe("DENY");
    expect(res304.headers.get("Referrer-Policy")).toBe("no-referrer");

    // 3. POST omits If-None-Match and rejects unexpected 304 with 502
    const fetchPost = createFetchMock(
      () => new Response(null, { status: 304, headers: { ETag: etag } })
    );
    vi.stubGlobal("fetch", fetchPost);

    const postRes = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents/action",
        {
          method: "POST",
          headers: {
            Origin: "https://ui.example.com",
            "Sec-Fetch-Site": "same-origin",
            "Content-Type": "application/json",
            "If-None-Match": etag,
          },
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
    const sentPostHeaders = fetchPost.mock.calls[0]![1]?.headers as Headers;
    expect(sentPostHeaders.get("If-None-Match")).toBeNull();
    expect(postRes.status).toBe(502);

    // 4. 301/302/307/308 redirects remain rejected with 502
    for (const status of [301, 302, 307, 308]) {
      vi.stubGlobal(
        "fetch",
        createFetchMock(
          () =>
            new Response(null, {
              status,
              headers: { Location: "https://evil.example.com/redirect" },
            })
        )
      );
      const redirectRes = await onRequest({
        request: new Request("https://ui.example.com/api/downloads/torrents"),
        env,
        params: { path: ["downloads", "torrents"] },
      });
      expect(redirectRes.status).toBe(502);
    }
  });

  it("proxies POST /api/indexers/:indexer_id/test, enforces POST + CSRF/JSON, and rejects invalid IDs", async () => {
    const fetchMock = createFetchMock(
      () =>
        new Response(
          JSON.stringify({
            id: "hdbits",
            status: "ok",
            latency_ms: 142,
            error: null,
            circuit_state: "closed",
            cooldown_remaining_s: 0,
            consecutive_failures: 0,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
    );
    vi.stubGlobal("fetch", fetchMock);
    const env = makeEnv();

    const okRes = await onRequest({
      request: new Request("https://ui.example.com/api/indexers/hdbits/test", {
        method: "POST",
        headers: {
          Origin: "https://ui.example.com",
          "Sec-Fetch-Site": "same-origin",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      }),
      env,
      params: { path: ["indexers", "hdbits", "test"] },
    });
    expect(okRes.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [upstreamUrl, init] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(upstreamUrl).toBe(
      "https://backend.example.com/indexers/hdbits/test"
    );
    expect(init.method).toBe("POST");
    expect((init.headers as Headers).get("Authorization")).toBe(
      "Bearer server-secret-token"
    );

    const wrongMethod = await onRequest({
      request: new Request("https://ui.example.com/api/indexers/hdbits/test", {
        method: "GET",
      }),
      env,
      params: { path: ["indexers", "hdbits", "test"] },
    });
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get("Allow")).toBe("POST");

    const invalidId = await onRequest({
      request: new Request(
        "https://ui.example.com/api/indexers/bad%20id!/test",
        {
          method: "POST",
          headers: {
            Origin: "https://ui.example.com",
            "Sec-Fetch-Site": "same-origin",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({}),
        }
      ),
      env,
      params: { path: ["indexers", "bad id!", "test"] },
    });
    expect(invalidId.status).toBe(400);

    const badOrigin = await onRequest({
      request: new Request("https://ui.example.com/api/indexers/hdbits/test", {
        method: "POST",
        headers: {
          Origin: "https://evil.example",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      }),
      env,
      params: { path: ["indexers", "hdbits", "test"] },
    });
    expect(badOrigin.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("proxies GET /api/downloads/torrent/inspect with query string and rejects non-GET with 405", async () => {
    const fetchMock = createFetchMock(
      () =>
        new Response(
          JSON.stringify({
            source: "torrent",
            name: "Ubuntu.iso",
            total_size: 1024,
            total_files: 1,
            truncated: false,
            files: [{ path: "Ubuntu.iso", size: 1024 }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
    );
    vi.stubGlobal("fetch", fetchMock);
    const env = makeEnv();

    const okRes = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrent/inspect?url=https%3A%2F%2Fjackett.local%2Fdl%2Ftest"
      ),
      env,
      params: { path: ["downloads", "torrent", "inspect"] },
    });
    expect(okRes.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]![0]).toBe(
      "https://backend.example.com/downloads/torrent/inspect?url=https%3A%2F%2Fjackett.local%2Fdl%2Ftest"
    );

    const wrongMethod = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrent/inspect",
        { method: "POST" }
      ),
      env,
      params: { path: ["downloads", "torrent", "inspect"] },
    });
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get("Allow")).toBe("GET");
  });

  it("proxies POST /api/downloads/speed-limit and enforces POST + CSRF/JSON checks", async () => {
    const fetchMock = createFetchMock(
      () =>
        new Response(
          JSON.stringify({ client_id: "qbit", alt_speed_enabled: true }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
    );
    vi.stubGlobal("fetch", fetchMock);
    const env = makeEnv();

    const okRes = await onRequest({
      request: new Request("https://ui.example.com/api/downloads/speed-limit", {
        method: "POST",
        headers: {
          Origin: "https://ui.example.com",
          "Sec-Fetch-Site": "same-origin",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ client_id: "qbit", alt_speed_enabled: true }),
      }),
      env,
      params: { path: ["downloads", "speed-limit"] },
    });
    expect(okRes.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]![0]).toBe(
      "https://backend.example.com/downloads/speed-limit"
    );

    const wrongMethod = await onRequest({
      request: new Request("https://ui.example.com/api/downloads/speed-limit", {
        method: "GET",
      }),
      env,
      params: { path: ["downloads", "speed-limit"] },
    });
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get("Allow")).toBe("POST");

    const badContentType = await onRequest({
      request: new Request("https://ui.example.com/api/downloads/speed-limit", {
        method: "POST",
        headers: {
          Origin: "https://ui.example.com",
          "Sec-Fetch-Site": "same-origin",
          "Content-Type": "text/plain",
        },
        body: "toggle",
      }),
      env,
      params: { path: ["downloads", "speed-limit"] },
    });
    expect(badContentType.status).toBe(415);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns 504 when a non-SSE upstream route exceeds proxy timeout", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const resPromise = onRequest({
      request: new Request("https://ui.example.com/api/indexers", {
        method: "GET",
      }),
      env: makeEnv(),
      params: { path: ["indexers"] },
    });

    await vi.advanceTimersByTimeAsync(36_000);
    const res = await resPromise;
    expect(res.status).toBe(504);
    vi.useRealTimers();
  });

  it("returns 499 when the client aborts an in-flight proxied request", async () => {
    const caller = new AbortController();
    const fetchMock = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            reject(err);
          });
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const resPromise = onRequest({
      request: new Request("https://ui.example.com/api/indexers", {
        method: "GET",
        signal: caller.signal,
      }),
      env: makeEnv(),
      params: { path: ["indexers"] },
    });

    caller.abort();
    const res = await resPromise;
    expect(res.status).toBe(499);
  });

  it("proxies GET and POST /api/downloads/torrents/files and enforces method/CSRF checks", async () => {
    const fetchMock = createFetchMock(
      () =>
        new Response(
          JSON.stringify({
            client_id: "qbit",
            info_hash: "abc123",
            files: [
              {
                index: 0,
                path: "movie.mkv",
                size: 1000,
                progress: 0.5,
                priority: 1,
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
    );
    vi.stubGlobal("fetch", fetchMock);
    const env = makeEnv();

    const getRes = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents/files?hash=abc123&client_id=qbit",
        { method: "GET" }
      ),
      env,
      params: { path: ["downloads", "torrents", "files"] },
    });
    expect(getRes.status).toBe(200);
    expect(fetchMock.mock.calls[0]![0]).toBe(
      "https://backend.example.com/downloads/torrents/files?hash=abc123&client_id=qbit"
    );

    const postRes = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents/files",
        {
          method: "POST",
          headers: {
            Origin: "https://ui.example.com",
            "Sec-Fetch-Site": "same-origin",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            client_id: "qbit",
            hash: "abc123",
            file_indices: [0],
            priority: 0,
          }),
        }
      ),
      env,
      params: { path: ["downloads", "torrents", "files"] },
    });
    expect(postRes.status).toBe(200);
    expect(fetchMock.mock.calls[1]![0]).toBe(
      "https://backend.example.com/downloads/torrents/files"
    );

    const wrongMethod = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents/files",
        { method: "DELETE" }
      ),
      env,
      params: { path: ["downloads", "torrents", "files"] },
    });
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get("Allow")).toBe("GET, POST");

    const badOrigin = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents/files",
        {
          method: "POST",
          headers: {
            Origin: "https://evil.example.com",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            hash: "abc123",
            file_indices: [0],
            priority: 0,
          }),
        }
      ),
      env,
      params: { path: ["downloads", "torrents", "files"] },
    });
    expect(badOrigin.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("proxies POST /api/downloads/torrents/metadata and enforces method/CSRF/JSON checks", async () => {
    const fetchMock = createFetchMock(
      () =>
        new Response(
          JSON.stringify({
            client_id: "qbit",
            hashes: ["abc123"],
            success: true,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
    );
    vi.stubGlobal("fetch", fetchMock);
    const env = makeEnv();

    const okRes = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents/metadata",
        {
          method: "POST",
          headers: {
            Origin: "https://ui.example.com",
            "Sec-Fetch-Site": "same-origin",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            client_id: "qbit",
            hashes: ["abc123"],
            category: "movies",
          }),
        }
      ),
      env,
      params: { path: ["downloads", "torrents", "metadata"] },
    });
    expect(okRes.status).toBe(200);
    expect(fetchMock.mock.calls[0]![0]).toBe(
      "https://backend.example.com/downloads/torrents/metadata"
    );

    const wrongMethod = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents/metadata",
        { method: "GET" }
      ),
      env,
      params: { path: ["downloads", "torrents", "metadata"] },
    });
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get("Allow")).toBe("POST");

    const badContentType = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents/metadata",
        {
          method: "POST",
          headers: {
            Origin: "https://ui.example.com",
            "Sec-Fetch-Site": "same-origin",
            "Content-Type": "text/plain",
          },
          body: "category=movies",
        }
      ),
      env,
      params: { path: ["downloads", "torrents", "metadata"] },
    });
    expect(badContentType.status).toBe(415);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("proxies GET /api/downloads/torrents/diagnostics and rejects non-GET methods", async () => {
    const fetchMock = createFetchMock(
      () =>
        new Response(
          JSON.stringify({
            client_id: "qbit",
            hash: "abc123",
            trackers: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
    );
    vi.stubGlobal("fetch", fetchMock);
    const env = makeEnv();

    const okRes = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents/diagnostics?hash=abc123&client_id=qbit",
        { method: "GET" }
      ),
      env,
      params: { path: ["downloads", "torrents", "diagnostics"] },
    });
    expect(okRes.status).toBe(200);
    expect(fetchMock.mock.calls[0]![0]).toBe(
      "https://backend.example.com/downloads/torrents/diagnostics?hash=abc123&client_id=qbit"
    );

    const wrongMethod = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents/diagnostics",
        { method: "POST" }
      ),
      env,
      params: { path: ["downloads", "torrents", "diagnostics"] },
    });
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get("Allow")).toBe("GET");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("proxies GET /api/search with SSE headers and rejects non-GET methods", async () => {
    const fetchMock = createFetchMock(
      () =>
        new Response("event: result\ndata: {}\n\n", {
          status: 200,
          headers: { "Content-Type": "text/event-stream; charset=utf-8" },
        })
    );
    vi.stubGlobal("fetch", fetchMock);
    const env = makeEnv();

    const okRes = await onRequest({
      request: new Request(
        "https://ui.example.com/api/search?q=ubuntu&cat=4000",
        {
          method: "GET",
          headers: { Accept: "text/event-stream" },
        }
      ),
      env,
      params: { path: ["search"] },
    });
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Content-Type")).toBe(
      "text/event-stream; charset=utf-8"
    );
    expect(okRes.headers.get("Cache-Control")).toBe("no-cache, no-transform");
    expect(okRes.headers.get("X-Accel-Buffering")).toBe("no");
    expect(fetchMock.mock.calls[0]![0]).toBe(
      "https://backend.example.com/search?q=ubuntu&cat=4000"
    );

    const wrongMethod = await onRequest({
      request: new Request("https://ui.example.com/api/search", {
        method: "POST",
      }),
      env,
      params: { path: ["search"] },
    });
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get("Allow")).toBe("GET");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("proxies GET /api/search/:indexer_id, enforces SSE headers, method check, and INDEXER_ID_PATTERN", async () => {
    const fetchMock = createFetchMock(
      () =>
        new Response("event: complete\ndata: {}\n\n", {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        })
    );
    vi.stubGlobal("fetch", fetchMock);
    const env = makeEnv();

    const okRes = await onRequest({
      request: new Request(
        "https://ui.example.com/api/search/my_indexer-1.test?q=dune",
        {
          method: "GET",
          headers: { Accept: "text/event-stream" },
        }
      ),
      env,
      params: { path: ["search", "my_indexer-1.test"] },
    });
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Cache-Control")).toBe("no-cache, no-transform");
    expect(okRes.headers.get("X-Accel-Buffering")).toBe("no");
    expect(fetchMock.mock.calls[0]![0]).toBe(
      "https://backend.example.com/search/my_indexer-1.test?q=dune"
    );

    const wrongMethod = await onRequest({
      request: new Request("https://ui.example.com/api/search/my_indexer-1", {
        method: "POST",
      }),
      env,
      params: { path: ["search", "my_indexer-1"] },
    });
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get("Allow")).toBe("GET");

    for (const badId of [
      "bad indexer",
      "bad$id!",
      "a".repeat(129),
      "foo%20bar",
    ]) {
      const badRes = await onRequest({
        request: new Request(
          `https://ui.example.com/api/search/${encodeURIComponent(badId)}`,
          { method: "GET" }
        ),
        env,
        params: { path: ["search", badId] },
      });
      expect(badRes.status).toBe(400);
      await expect(badRes.json()).resolves.toEqual({
        detail: "Invalid indexer ID",
      });
    }

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
