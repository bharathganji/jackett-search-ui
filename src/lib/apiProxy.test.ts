import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  type ProxyEnv,
  _resetJwksCacheForTests,
  onRequest,
} from "../../functions/api/[[path]]";

const TEAM_DOMAIN = "myteam.cloudflareaccess.com";
const ACCESS_AUD = "test-aud-tag-12345";
const CERTS_URL = `https://${TEAM_DOMAIN}/cdn-cgi/access/certs`;

let primaryKeyPair: CryptoKeyPair;
let primaryJwk: JsonWebKey & { kid: string };
let rotatedKeyPair: CryptoKeyPair;
let rotatedJwk: JsonWebKey & { kid: string };

function base64UrlEncode(input: Uint8Array | string): string {
  const bytes =
    typeof input === "string" ? new TextEncoder().encode(input) : input;
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function signJwt(
  payloadOverrides: Record<string, unknown> = {},
  options: {
    keyPair?: CryptoKeyPair;
    headerOverrides?: Record<string, unknown>;
  } = {}
): Promise<string> {
  const kp = options.keyPair ?? primaryKeyPair;
  const now = Math.floor(Date.now() / 1000);
  const header = {
    alg: "RS256",
    typ: "JWT",
    kid: kp === rotatedKeyPair ? "kid-2" : "kid-1",
    ...options.headerOverrides,
  };
  const payload = {
    iss: `https://${TEAM_DOMAIN}`,
    aud: [ACCESS_AUD],
    exp: now + 300,
    iat: now - 10,
    nbf: now - 10,
    sub: "user-123",
    ...payloadOverrides,
  };
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = new TextEncoder().encode(
    `${encodedHeader}.${encodedPayload}`
  );
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    kp.privateKey,
    signingInput
  );
  const encodedSignature = base64UrlEncode(new Uint8Array(signature));
  return `${encodedHeader}.${encodedPayload}.${encodedSignature}`;
}

function makeEnv(overrides: Partial<ProxyEnv> = {}): ProxyEnv {
  return {
    JACKETT_API_URL: "https://backend.example.com",
    APP_AUTH_TOKEN: "server-secret-token",
    CF_ACCESS_TEAM_DOMAIN: TEAM_DOMAIN,
    CF_ACCESS_AUD: ACCESS_AUD,
    ...overrides,
  };
}

function makeJwksResponse(
  keys: Array<JsonWebKey & { kid: string }> = [primaryJwk]
): Response {
  return new Response(JSON.stringify({ keys }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function createFetchMock(
  upstreamHandler: (
    url: string,
    init?: RequestInit
  ) => Promise<Response> | Response,
  jwksKeys: Array<JsonWebKey & { kid: string }> = [primaryJwk]
) {
  return vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.toString();
    if (url === CERTS_URL) {
      return makeJwksResponse(jwksKeys);
    }
    return upstreamHandler(url, init);
  });
}

describe("Cloudflare Pages Function API proxy (functions/api/[[path]].ts)", () => {
  beforeAll(async () => {
    primaryKeyPair = await crypto.subtle.generateKey(
      {
        name: "RSASSA-PKCS1-v1_5",
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: "SHA-256",
      },
      true,
      ["sign", "verify"]
    );
    const exportedPrimary = await crypto.subtle.exportKey(
      "jwk",
      primaryKeyPair.publicKey
    );
    primaryJwk = { ...exportedPrimary, kid: "kid-1", alg: "RS256", use: "sig" };

    rotatedKeyPair = await crypto.subtle.generateKey(
      {
        name: "RSASSA-PKCS1-v1_5",
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: "SHA-256",
      },
      true,
      ["sign", "verify"]
    );
    const exportedRotated = await crypto.subtle.exportKey(
      "jwk",
      rotatedKeyPair.publicKey
    );
    rotatedJwk = { ...exportedRotated, kid: "kid-2", alg: "RS256", use: "sig" };
  });

  beforeEach(() => {
    _resetJwksCacheForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fails closed with HTTP 503 when required env vars are missing", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const cases: ProxyEnv[] = [
      {
        JACKETT_API_URL: "https://backend.example.com",
        CF_ACCESS_TEAM_DOMAIN: TEAM_DOMAIN,
        CF_ACCESS_AUD: ACCESS_AUD,
      },
      {
        APP_AUTH_TOKEN: "server-secret",
        CF_ACCESS_TEAM_DOMAIN: TEAM_DOMAIN,
        CF_ACCESS_AUD: ACCESS_AUD,
      },
      {
        JACKETT_API_URL: "https://backend.example.com",
        APP_AUTH_TOKEN: "server-secret",
        CF_ACCESS_AUD: ACCESS_AUD,
      },
      {
        JACKETT_API_URL: "https://backend.example.com",
        APP_AUTH_TOKEN: "server-secret",
        CF_ACCESS_TEAM_DOMAIN: TEAM_DOMAIN,
      },
      {
        JACKETT_API_URL: "https://backend.example.com",
        APP_AUTH_TOKEN: "server-secret",
      },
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

  it("rejects unauthenticated requests across all nine allowlisted routes with HTTP 401 and zero upstream calls", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const env = makeEnv();

    const routes: Array<{
      method: string;
      url: string;
      path: string[];
    }> = [
      {
        method: "GET",
        url: "https://ui.example.com/api/indexers",
        path: ["indexers"],
      },
      {
        method: "GET",
        url: "https://ui.example.com/api/search?query=test",
        path: ["search"],
      },
      {
        method: "GET",
        url: "https://ui.example.com/api/search/1337x?query=test",
        path: ["search", "1337x"],
      },
      {
        method: "POST",
        url: "https://ui.example.com/api/search/multiple",
        path: ["search", "multiple"],
      },
      {
        method: "GET",
        url: "https://ui.example.com/api/downloads/clients",
        path: ["downloads", "clients"],
      },
      {
        method: "GET",
        url: "https://ui.example.com/api/downloads/torrent?url=https://x",
        path: ["downloads", "torrent"],
      },
      {
        method: "GET",
        url: "https://ui.example.com/api/downloads/torrents",
        path: ["downloads", "torrents"],
      },
      {
        method: "POST",
        url: "https://ui.example.com/api/downloads/send",
        path: ["downloads", "send"],
      },
      {
        method: "POST",
        url: "https://ui.example.com/api/downloads/torrents/action",
        path: ["downloads", "torrents", "action"],
      },
    ];

    for (const route of routes) {
      const res = await onRequest({
        request: new Request(route.url, { method: route.method }),
        env,
        params: { path: route.path },
      });
      expect(res.status).toBe(401);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects expired, future nbf, wrong iss, wrong aud, wrong alg, and tampered signature JWTs with 401", async () => {
    const fetchMock = createFetchMock(() => {
      throw new Error("Upstream must not be called");
    });
    vi.stubGlobal("fetch", fetchMock);
    const env = makeEnv();
    const now = Math.floor(Date.now() / 1000);

    const expiredJwt = await signJwt({ exp: now - 300 });
    const futureNbfJwt = await signJwt({ nbf: now + 300 });
    const wrongIssJwt = await signJwt({
      iss: "https://evil.cloudflareaccess.com",
    });
    const wrongAudJwt = await signJwt({ aud: ["other-aud"] });
    const wrongAlgJwt = await signJwt(
      {},
      { headerOverrides: { alg: "HS256" } }
    );
    const validJwt = await signJwt();
    const tamperedJwt = `${validJwt.slice(0, -4)}AAAA`;

    const invalidTokens = [
      "not-a-jwt",
      "a.b",
      expiredJwt,
      futureNbfJwt,
      wrongIssJwt,
      wrongAudJwt,
      wrongAlgJwt,
      tamperedJwt,
    ];

    for (const token of invalidTokens) {
      const res = await onRequest({
        request: new Request("https://ui.example.com/api/downloads/clients", {
          headers: { "Cf-Access-Jwt-Assertion": token },
        }),
        env,
        params: { path: ["downloads", "clients"] },
      });
      expect(res.status).toBe(401);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
    }

    // Only JWKS fetches may have occurred, never upstream backend
    const upstreamCalls = fetchMock.mock.calls.filter(
      ([url]) => url !== CERTS_URL
    );
    expect(upstreamCalls).toHaveLength(0);
  });

  it("accepts valid JWT from CF_Authorization cookie and never forwards auth/cookie headers upstream", async () => {
    const jwt = await signJwt();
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
          Cookie: `other=1; CF_Authorization=${jwt}; theme=dark`,
          Authorization: "Bearer caller-supplied-token",
        },
      }),
      env: makeEnv(),
      params: { path: ["downloads", "clients"] },
    });

    expect(res.status).toBe(200);
    const upstreamCalls = fetchMock.mock.calls.filter(
      ([url]) => url !== CERTS_URL
    );
    expect(upstreamCalls).toHaveLength(1);
    const [, init] = upstreamCalls[0] as [string, RequestInit];
    const headers = init.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer server-secret-token");
    expect(headers.get("Cookie")).toBeNull();
    expect(headers.get("Cf-Access-Jwt-Assertion")).toBeNull();
  });

  it("caches JWKS keys and refreshes once on unknown kid", async () => {
    const jwt1 = await signJwt({}, { keyPair: primaryKeyPair });
    const jwt2 = await signJwt({}, { keyPair: rotatedKeyPair });

    let jwksFetchCount = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url === CERTS_URL) {
        jwksFetchCount += 1;
        return jwksFetchCount === 1
          ? makeJwksResponse([primaryJwk])
          : makeJwksResponse([primaryJwk, rotatedJwk]);
      }
      return new Response(JSON.stringify({ indexers: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    const env = makeEnv();

    // First call fetches JWKS
    const res1 = await onRequest({
      request: new Request("https://ui.example.com/api/indexers", {
        headers: { "Cf-Access-Jwt-Assertion": jwt1 },
      }),
      env,
      params: { path: ["indexers"] },
    });
    expect(res1.status).toBe(200);
    expect(jwksFetchCount).toBe(1);

    // Second call with same kid uses cache
    const res2 = await onRequest({
      request: new Request("https://ui.example.com/api/indexers", {
        headers: { "Cf-Access-Jwt-Assertion": jwt1 },
      }),
      env,
      params: { path: ["indexers"] },
    });
    expect(res2.status).toBe(200);
    expect(jwksFetchCount).toBe(1);

    // Call with rotated kid refreshes JWKS once
    const res3 = await onRequest({
      request: new Request("https://ui.example.com/api/indexers", {
        headers: { "Cf-Access-Jwt-Assertion": jwt2 },
      }),
      env,
      params: { path: ["indexers"] },
    });
    expect(res3.status).toBe(200);
    expect(jwksFetchCount).toBe(2);
  });

  it("rejects cross-origin POST (403) and non-JSON Content-Type (415) across all three POST routes even with a valid JWT", async () => {
    const jwt = await signJwt();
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
            "Cf-Access-Jwt-Assertion": jwt,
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
            "Cf-Access-Jwt-Assertion": jwt,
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
            "Cf-Access-Jwt-Assertion": jwt,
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
            "Cf-Access-Jwt-Assertion": jwt,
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

    const upstreamCalls = fetchMock.mock.calls.filter(
      ([url]) => url !== CERTS_URL
    );
    expect(upstreamCalls).toHaveLength(0);
  });

  it("blocks all 4 security verification harness cases with zero upstream requests", async () => {
    const upstreamRequests: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      upstreamRequests.push(url);
      return new Response("ok", { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const unconfiguredEnv = {
      JACKETT_API_URL: "https://backend.example.com",
      APP_AUTH_TOKEN: "canary-token",
    };

    const getClientsRes = await onRequest({
      request: new Request("https://ui.example.test/api/downloads/clients", {
        method: "GET",
      }),
      env: unconfiguredEnv,
      params: { path: ["downloads", "clients"] },
    });
    const postSendRes = await onRequest({
      request: new Request("https://ui.example.test/api/downloads/send", {
        method: "POST",
        headers: {
          Origin: "https://untrusted.example",
          "Sec-Fetch-Site": "cross-site",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ client_id: "qbit", items: [] }),
      }),
      env: unconfiguredEnv,
      params: { path: ["downloads", "send"] },
    });
    const getTorrentsRes = await onRequest({
      request: new Request("https://ui.example.test/api/downloads/torrents", {
        method: "GET",
      }),
      env: unconfiguredEnv,
      params: { path: ["downloads", "torrents"] },
    });
    const postActionRes = await onRequest({
      request: new Request(
        "https://ui.example.test/api/downloads/torrents/action",
        {
          method: "POST",
          headers: {
            Origin: "https://untrusted.example",
            "Sec-Fetch-Site": "cross-site",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            hashes: ["0123456789abcdef0123456789abcdef01234567"],
            action: "remove",
            delete_files: true,
          }),
        }
      ),
      env: unconfiguredEnv,
      params: { path: ["downloads", "torrents", "action"] },
    });

    for (const res of [
      getClientsRes,
      postSendRes,
      getTorrentsRes,
      postActionRes,
    ]) {
      expect([401, 403, 503]).toContain(res.status);
    }
    expect(upstreamRequests).toHaveLength(0);
  });

  it("rejects unknown paths and path traversal with 404 and disallowed methods with 405", async () => {
    const jwt = await signJwt();
    const fetchMock = createFetchMock(() => {
      throw new Error("Upstream must not be called");
    });
    vi.stubGlobal("fetch", fetchMock);
    const env = makeEnv();

    const unknownPath = await onRequest({
      request: new Request("https://ui.example.com/api/admin/secrets", {
        headers: { "Cf-Access-Jwt-Assertion": jwt },
      }),
      env,
      params: { path: ["admin", "secrets"] },
    });
    expect(unknownPath.status).toBe(404);

    const traversal = await onRequest({
      request: new Request("https://ui.example.com/api/search/..", {
        headers: { "Cf-Access-Jwt-Assertion": jwt },
      }),
      env,
      params: { path: ["search", ".."] },
    });
    expect(traversal.status).toBe(404);

    const wrongMethod = await onRequest({
      request: new Request("https://ui.example.com/api/indexers", {
        method: "POST",
        headers: { "Cf-Access-Jwt-Assertion": jwt },
      }),
      env,
      params: { path: ["indexers"] },
    });
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get("Allow")).toBe("GET");

    const getMultiple = await onRequest({
      request: new Request("https://ui.example.com/api/search/multiple", {
        method: "GET",
        headers: { "Cf-Access-Jwt-Assertion": jwt },
      }),
      env,
      params: { path: ["search", "multiple"] },
    });
    expect(getMultiple.status).toBe(405);
    expect(getMultiple.headers.get("Allow")).toBe("POST");

    const upstreamCalls = fetchMock.mock.calls.filter(
      ([url]) => url !== CERTS_URL
    );
    expect(upstreamCalls).toHaveLength(0);
  });

  it("proxies allowlisted GET /api/indexers with server-side Bearer auth", async () => {
    const jwt = await signJwt();
    const fetchMock = createFetchMock(
      () =>
        new Response(JSON.stringify({ indexers: [], total: 0 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await onRequest({
      request: new Request("https://ui.example.com/api/indexers?refresh=true", {
        headers: { "Cf-Access-Jwt-Assertion": jwt },
      }),
      env: makeEnv({ JACKETT_API_URL: "https://backend.example.com/" }),
      params: { path: ["indexers"] },
    });

    expect(res.status).toBe(200);
    const upstreamCalls = fetchMock.mock.calls.filter(
      ([url]) => url !== CERTS_URL
    );
    expect(upstreamCalls).toHaveLength(1);
    const [url, init] = upstreamCalls[0] as [string, RequestInit];
    expect(url).toBe("https://backend.example.com/indexers?refresh=true");
    const headers = init.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer server-secret-token");
  });

  it("streams SSE responses for POST /api/search/multiple without buffering", async () => {
    const jwt = await signJwt();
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
            "Cf-Access-Jwt-Assertion": jwt,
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
    const jwt = await signJwt();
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
      request: new Request("https://ui.example.com/api/downloads/clients", {
        headers: { "Cf-Access-Jwt-Assertion": jwt },
      }),
      env,
      params: { path: ["downloads", "clients"] },
    });
    expect(clientsRes.status).toBe(200);

    const sendRes = await onRequest({
      request: new Request("https://ui.example.com/api/downloads/send", {
        method: "POST",
        headers: {
          "Cf-Access-Jwt-Assertion": jwt,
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
        "https://ui.example.com/api/downloads/torrent?url=https%3A%2F%2Ftracker.example%2F1.torrent&filename=ubuntu",
        {
          headers: { "Cf-Access-Jwt-Assertion": jwt },
        }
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
    const jwt = await signJwt();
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
      request: new Request("https://ui.example.com/api/indexers", {
        headers: { "Cf-Access-Jwt-Assertion": jwt },
      }),
      env,
      params: { path: ["indexers"] },
    });
    expect(redirectRes.status).toBe(502);
    expect(redirectRes.headers.get("Location")).toBeNull();
    expect(redirectRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(redirectRes.headers.get("Cache-Control")).toBe("no-store");
    const upstreamCall = redirectFetch.mock.calls.find(
      ([url]) => url !== CERTS_URL
    ) as [string, RequestInit];
    expect(upstreamCall[1].redirect).toBe("manual");

    // 2. Upstream network error -> 502 JSON
    vi.stubGlobal(
      "fetch",
      createFetchMock(() => Promise.reject(new TypeError("Connection refused")))
    );
    const networkErrRes = await onRequest({
      request: new Request("https://ui.example.com/api/indexers", {
        headers: { "Cf-Access-Jwt-Assertion": jwt },
      }),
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
      request: new Request("https://ui.example.com/api/indexers", {
        headers: { "Cf-Access-Jwt-Assertion": jwt },
      }),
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
      request: new Request("https://ui.example.com/api/indexers", {
        headers: { "Cf-Access-Jwt-Assertion": jwt },
      }),
      env,
      params: { path: ["indexers"] },
    });
    expect(rateLimitRes.status).toBe(429);
    expect(rateLimitRes.headers.get("Retry-After")).toBe("30");
    expect(rateLimitRes.headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("forwards 302 magnet: redirects on /api/downloads/torrent and rejects non-magnet 302 redirects", async () => {
    const jwt = await signJwt();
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
        "https://ui.example.com/api/downloads/torrent?url=https%3A%2F%2Ftracker.example%2F1.torrent",
        { headers: { "Cf-Access-Jwt-Assertion": jwt } }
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
        "https://ui.example.com/api/downloads/torrent?url=https%3A%2F%2Ftracker.example%2F1.torrent",
        { headers: { "Cf-Access-Jwt-Assertion": jwt } }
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
      request: new Request("https://ui.example.com/api/indexers", {
        headers: { "Cf-Access-Jwt-Assertion": jwt },
      }),
      env,
      params: { path: ["indexers"] },
    });
    expect(otherRouteRes.status).toBe(502);
    expect(otherRouteRes.headers.get("Location")).toBeNull();
  });

  it("proxies allowlisted GET /api/downloads/torrents and POST /api/downloads/torrents/action", async () => {
    const jwt = await signJwt();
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
        "https://ui.example.com/api/downloads/torrents?client_id=qbit",
        { headers: { "Cf-Access-Jwt-Assertion": jwt } }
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
            "Cf-Access-Jwt-Assertion": jwt,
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

    const upstreamCalls = fetchMock.mock.calls.filter(
      ([url]) => url !== CERTS_URL
    );
    expect(upstreamCalls[0]![0]).toBe(
      "https://backend.example.com/downloads/torrents?client_id=qbit"
    );
    expect(upstreamCalls[1]![0]).toBe(
      "https://backend.example.com/downloads/torrents/action"
    );

    // Wrong HTTP method on torrents/action returns 405
    const wrongMethod = await onRequest({
      request: new Request(
        "https://ui.example.com/api/downloads/torrents/action",
        {
          method: "GET",
          headers: { "Cf-Access-Jwt-Assertion": jwt },
        }
      ),
      env,
      params: { path: ["downloads", "torrents", "action"] },
    });
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get("Allow")).toBe("POST");
  });
});
