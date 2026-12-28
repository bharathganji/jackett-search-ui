import { afterEach, describe, expect, it, vi } from "vitest";

import {
  MCP_PROXY_TIMEOUT_MS,
  type McpProxyEnv,
  onRequest,
} from "../../functions/mcp";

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

describe("Cloudflare Pages Function MCP proxy (functions/mcp.ts)", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("fails closed with HTTP 503 when JACKETT_API_URL is missing or invalid", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const badEnvs: McpProxyEnv[] = [
      {},
      { JACKETT_API_URL: "" },
      { JACKETT_API_URL: "   " },
      { JACKETT_API_URL: "not-a-valid-url" },
      { JACKETT_API_URL: "ftp://backend.example.com" },
    ];

    for (const env of badEnvs) {
      const res = await onRequest({
        request: new Request("https://ui.example.com/mcp", { method: "POST" }),
        env,
      });
      expect(res.status).toBe(503);
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    }

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects unsupported HTTP methods with HTTP 405 and Allow header", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    for (const method of ["PUT", "PATCH", "HEAD"]) {
      const res = await onRequest({
        request: new Request("https://ui.example.com/mcp", { method }),
        env: { JACKETT_API_URL: "https://backend.example.com" },
      });
      expect(res.status).toBe(405);
      expect(res.headers.get("Allow")).toBe("GET, POST, DELETE, OPTIONS");
    }

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("proxies POST, GET, DELETE, and OPTIONS without injecting APP_AUTH_TOKEN or forwarding Authorization/Cookie", async () => {
    const fetchMock = createFetchMock(
      () =>
        new Response(JSON.stringify({ jsonrpc: "2.0", result: {} }), {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "Mcp-Session-Id": "session-123",
            "Access-Control-Allow-Origin": "https://inspector.example.com",
            "Access-Control-Expose-Headers": "Mcp-Session-Id",
          },
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const envWithSecret = {
      JACKETT_API_URL: "https://backend.example.com/",
      APP_AUTH_TOKEN: "must-never-be-injected",
    } as McpProxyEnv;

    const postRes = await onRequest({
      request: new Request("https://ui.example.com/mcp?foo=bar", {
        method: "POST",
        headers: {
          Accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
          Origin: "https://inspector.example.com",
          "Mcp-Session-Id": "session-prev",
          "MCP-Protocol-Version": "2025-03-26",
          "Last-Event-ID": "evt-42",
          Authorization: "Bearer caller-token",
          Cookie: "session=secret-cookie",
        },
        body: JSON.stringify({ jsonrpc: "2.0", method: "initialize" }),
      }),
      env: envWithSecret,
    });

    expect(postRes.status).toBe(200);
    expect(postRes.headers.get("Mcp-Session-Id")).toBe("session-123");
    expect(postRes.headers.get("Access-Control-Allow-Origin")).toBe(
      "https://inspector.example.com"
    );
    expect(postRes.headers.get("Access-Control-Expose-Headers")).toBe(
      "Mcp-Session-Id"
    );

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://backend.example.com/mcp?foo=bar");
    expect(init.method).toBe("POST");
    expect(init.redirect).toBe("manual");

    const sentHeaders = init.headers as Headers;
    expect(sentHeaders.get("Accept")).toBe(
      "application/json, text/event-stream"
    );
    expect(sentHeaders.get("Content-Type")).toBe("application/json");
    expect(sentHeaders.get("Origin")).toBe("https://inspector.example.com");
    expect(sentHeaders.get("Mcp-Session-Id")).toBe("session-prev");
    expect(sentHeaders.get("MCP-Protocol-Version")).toBe("2025-03-26");
    expect(sentHeaders.get("Last-Event-ID")).toBe("evt-42");
    expect(sentHeaders.get("Authorization")).toBeNull();
    expect(sentHeaders.get("Cookie")).toBeNull();

    // DELETE and OPTIONS also succeed without Origin requirement
    const deleteRes = await onRequest({
      request: new Request("https://ui.example.com/mcp", {
        method: "DELETE",
        headers: { "Mcp-Session-Id": "session-123" },
      }),
      env: envWithSecret,
    });
    expect(deleteRes.status).toBe(200);

    const optionsRes = await onRequest({
      request: new Request("https://ui.example.com/mcp", {
        method: "OPTIONS",
        headers: {
          Origin: "https://inspector.example.com",
          "Access-Control-Request-Method": "POST",
          "Access-Control-Request-Headers": "Mcp-Session-Id",
        },
      }),
      env: envWithSecret,
    });
    expect(optionsRes.status).toBe(200);
  });

  it("preserves SSE streaming headers on text/event-stream responses", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode("event: message\ndata: {}\n\n"));
        controller.close();
      },
    });
    vi.stubGlobal(
      "fetch",
      createFetchMock(
        () =>
          new Response(stream, {
            status: 200,
            headers: {
              "Content-Type": "text/event-stream; charset=utf-8",
              "Mcp-Session-Id": "sess-sse",
            },
          })
      )
    );

    const res = await onRequest({
      request: new Request("https://ui.example.com/mcp", {
        method: "GET",
        headers: { Accept: "text/event-stream" },
      }),
      env: { JACKETT_API_URL: "https://backend.example.com" },
    });

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe(
      "text/event-stream; charset=utf-8"
    );
    expect(res.headers.get("Cache-Control")).toBe("no-cache, no-transform");
    expect(res.headers.get("X-Accel-Buffering")).toBe("no");
    expect(res.headers.get("Mcp-Session-Id")).toBe("sess-sse");
    expect(await res.text()).toBe("event: message\ndata: {}\n\n");
  });

  it("handles 204 No Content, 3xx redirects (502), network errors (502), and aborts (499)", async () => {
    const env: McpProxyEnv = { JACKETT_API_URL: "https://backend.example.com" };

    vi.stubGlobal(
      "fetch",
      createFetchMock(() => new Response(null, { status: 204 }))
    );
    const noContentRes = await onRequest({
      request: new Request("https://ui.example.com/mcp", { method: "OPTIONS" }),
      env,
    });
    expect(noContentRes.status).toBe(204);
    expect(noContentRes.body).toBeNull();

    vi.stubGlobal(
      "fetch",
      createFetchMock(
        () =>
          new Response(null, {
            status: 302,
            headers: { Location: "https://internal.local/other" },
          })
      )
    );
    const redirectRes = await onRequest({
      request: new Request("https://ui.example.com/mcp", { method: "GET" }),
      env,
    });
    expect(redirectRes.status).toBe(502);

    vi.stubGlobal(
      "fetch",
      createFetchMock(() => Promise.reject(new TypeError("Connection refused")))
    );
    const errRes = await onRequest({
      request: new Request("https://ui.example.com/mcp", { method: "POST" }),
      env,
    });
    expect(errRes.status).toBe(502);

    vi.stubGlobal(
      "fetch",
      createFetchMock(() =>
        Promise.reject(new DOMException("Aborted", "AbortError"))
      )
    );
    const abortRes = await onRequest({
      request: new Request("https://ui.example.com/mcp", { method: "GET" }),
      env,
    });
    expect(abortRes.status).toBe(499);
  });

  it("forwards CF-Connecting-IP and Content-Length when non-empty and omits them when absent or empty", async () => {
    const fetchMock = createFetchMock(
      () =>
        new Response(JSON.stringify({ jsonrpc: "2.0", result: {} }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const env = {
      JACKETT_API_URL: "https://backend.example.com",
      APP_AUTH_TOKEN: "must-never-be-injected",
    } as McpProxyEnv;

    const payload = JSON.stringify({ jsonrpc: "2.0", method: "tools/list" });
    const postWithHeaders = await onRequest({
      request: new Request("https://ui.example.com/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": String(payload.length),
          "CF-Connecting-IP": "203.0.113.42",
          Authorization: "Bearer caller-secret",
          Cookie: "sid=secret",
        },
        body: payload,
      }),
      env,
    });
    expect(postWithHeaders.status).toBe(200);

    const firstInit = fetchMock.mock.calls[0]![1] as RequestInit;
    const firstHeaders = firstInit.headers as Headers;
    expect(firstHeaders.get("CF-Connecting-IP")).toBe("203.0.113.42");
    expect(firstHeaders.get("Content-Length")).toBe(String(payload.length));
    expect(firstHeaders.get("Authorization")).toBeNull();
    expect(firstHeaders.get("Cookie")).toBeNull();

    // Empty / absent CF-Connecting-IP and Content-Length are not forwarded
    const postWithoutHeaders = await onRequest({
      request: new Request("https://ui.example.com/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": "",
          "CF-Connecting-IP": "   ",
        },
        body: payload,
      }),
      env,
    });
    expect(postWithoutHeaders.status).toBe(200);

    const secondInit = fetchMock.mock.calls[1]![1] as RequestInit;
    const secondHeaders = secondInit.headers as Headers;
    expect(secondHeaders.get("CF-Connecting-IP")).toBeNull();
    expect(secondHeaders.get("Content-Length")).toBeNull();
  });

  it("strips Content-Type and Content-Length on GET, DELETE, and OPTIONS while preserving non-body headers", async () => {
    const fetchMock = createFetchMock(
      () =>
        new Response(null, {
          status: 204,
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const env: McpProxyEnv = {
      JACKETT_API_URL: "https://backend.example.com",
    };

    for (const method of ["GET", "DELETE", "OPTIONS"] as const) {
      const res = await onRequest({
        request: new Request("https://ui.example.com/mcp", {
          method,
          headers: {
            Accept: "text/event-stream",
            "Content-Type": "application/json",
            "Content-Length": "42",
            "CF-Connecting-IP": "198.51.100.7",
            Origin: "https://ui.example.com",
            "Mcp-Session-Id": "session-abc",
            "MCP-Protocol-Version": "2025-03-26",
            "Last-Event-ID": "evt-99",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Content-Type, Mcp-Session-Id",
            Authorization: "Bearer should-not-forward",
            Cookie: "sid=should-not-forward",
          },
        }),
        env,
      });

      expect(res.status).toBe(204);
      const lastCall = fetchMock.mock.calls[fetchMock.mock.calls.length - 1]!;
      const sentHeaders = (lastCall[1] as RequestInit).headers as Headers;
      expect(sentHeaders.get("Content-Type")).toBeNull();
      expect(sentHeaders.get("Content-Length")).toBeNull();
      expect(sentHeaders.get("Accept")).toBe("text/event-stream");
      expect(sentHeaders.get("CF-Connecting-IP")).toBe("198.51.100.7");
      expect(sentHeaders.get("Origin")).toBe("https://ui.example.com");
      expect(sentHeaders.get("Mcp-Session-Id")).toBe("session-abc");
      expect(sentHeaders.get("MCP-Protocol-Version")).toBe("2025-03-26");
      expect(sentHeaders.get("Last-Event-ID")).toBe("evt-99");
      expect(sentHeaders.get("Access-Control-Request-Method")).toBe("POST");
      expect(sentHeaders.get("Access-Control-Request-Headers")).toBe(
        "Content-Type, Mcp-Session-Id"
      );
      expect(sentHeaders.get("Authorization")).toBeNull();
      expect(sentHeaders.get("Cookie")).toBeNull();
    }
  });

  it("forwards non-empty Content-Type and Content-Length on POST and omits empty or whitespace-only values", async () => {
    const fetchMock = createFetchMock(
      () =>
        new Response(JSON.stringify({ jsonrpc: "2.0", result: {} }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const env: McpProxyEnv = {
      JACKETT_API_URL: "https://backend.example.com",
    };

    const payload = JSON.stringify({ jsonrpc: "2.0", method: "ping" });
    const resNonEmpty = await onRequest({
      request: new Request("https://ui.example.com/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Length": String(payload.length),
        },
        body: payload,
      }),
      env,
    });
    expect(resNonEmpty.status).toBe(200);

    const nonEmptyHeaders = (fetchMock.mock.calls[0]![1] as RequestInit)
      .headers as Headers;
    expect(nonEmptyHeaders.get("Content-Type")).toBe(
      "application/json; charset=utf-8"
    );
    expect(nonEmptyHeaders.get("Content-Length")).toBe(String(payload.length));

    const resBlank = await onRequest({
      request: new Request("https://ui.example.com/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "   ",
          "Content-Length": "   ",
        },
      }),
      env,
    });
    expect(resBlank.status).toBe(200);

    const blankHeaders = (fetchMock.mock.calls[1]![1] as RequestInit)
      .headers as Headers;
    expect(blankHeaders.get("Content-Type")).toBeNull();
    expect(blankHeaders.get("Content-Length")).toBeNull();
  });

  it("serves trailing-slash /mcp/ requests and forwards them to ${JACKETT_API_URL}/mcp with query string preserved", async () => {
    const fetchMock = createFetchMock(
      () =>
        new Response(JSON.stringify({ jsonrpc: "2.0", result: {} }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const env: McpProxyEnv = {
      JACKETT_API_URL: "https://backend.example.com/",
    };

    const resWithQuery = await onRequest({
      request: new Request("https://ui.example.com/mcp/?session=abc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", method: "initialize" }),
      }),
      env,
    });
    expect(resWithQuery.status).toBe(200);
    expect(fetchMock.mock.calls[0]![0]).toBe(
      "https://backend.example.com/mcp?session=abc"
    );

    const resNoQuery = await onRequest({
      request: new Request("https://ui.example.com/mcp/", {
        method: "GET",
        headers: { Accept: "text/event-stream" },
      }),
      env,
    });
    expect(resNoQuery.status).toBe(200);
    expect(fetchMock.mock.calls[1]![0]).toBe("https://backend.example.com/mcp");
  });

  it("times out stalled POST, DELETE, and OPTIONS requests after 35s with HTTP 504 JSON", async () => {
    vi.useFakeTimers();
    expect(MCP_PROXY_TIMEOUT_MS).toBe(35_000);

    const env: McpProxyEnv = { JACKETT_API_URL: "https://backend.example.com" };

    for (const method of ["POST", "DELETE", "OPTIONS"] as const) {
      const fetchMock = createFetchMock(
        (_url, init) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener(
              "abort",
              () => reject(new DOMException("Aborted", "AbortError")),
              { once: true }
            );
          })
      );
      vi.stubGlobal("fetch", fetchMock);

      const responsePromise = onRequest({
        request: new Request("https://ui.example.com/mcp", {
          method,
          ...(method === "POST"
            ? {
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ jsonrpc: "2.0", method: "tools/call" }),
              }
            : {}),
        }),
        env,
      });

      await vi.advanceTimersByTimeAsync(MCP_PROXY_TIMEOUT_MS);
      const res = await responsePromise;

      expect(res.status).toBe(504);
      expect(res.headers.get("Content-Type")).toBe(
        "application/json; charset=utf-8"
      );
      expect(res.headers.get("Cache-Control")).toBe("no-store");
      await expect(res.json()).resolves.toEqual({
        detail: "Gateway timeout: Upstream MCP server took too long to respond",
      });
    }
  });

  it("returns HTTP 499 JSON when the client aborts before or during a non-GET request", async () => {
    vi.useFakeTimers();
    const env: McpProxyEnv = { JACKETT_API_URL: "https://backend.example.com" };

    // 1. Pre-aborted client signal skips fetch entirely and returns 499
    const preAbortedFetch = vi.fn();
    vi.stubGlobal("fetch", preAbortedFetch);
    const preAbortedController = new AbortController();
    preAbortedController.abort();

    const preAbortedRes = await onRequest({
      request: new Request("https://ui.example.com/mcp", {
        method: "POST",
        signal: preAbortedController.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", method: "tools/list" }),
      }),
      env,
    });
    expect(preAbortedRes.status).toBe(499);
    expect(preAbortedRes.headers.get("Content-Type")).toBe(
      "application/json; charset=utf-8"
    );
    expect(preAbortedRes.headers.get("Cache-Control")).toBe("no-store");
    await expect(preAbortedRes.json()).resolves.toEqual({
      detail: "Request cancelled",
    });
    expect(preAbortedFetch).not.toHaveBeenCalled();

    // 2. Client aborts mid-flight before the 35s timeout -> 499 (not 504)
    const inFlightController = new AbortController();
    const inFlightFetch = createFetchMock(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener(
            "abort",
            () => reject(new DOMException("Aborted", "AbortError")),
            { once: true }
          );
        })
    );
    vi.stubGlobal("fetch", inFlightFetch);

    const inFlightPromise = onRequest({
      request: new Request("https://ui.example.com/mcp", {
        method: "POST",
        signal: inFlightController.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", method: "tools/call" }),
      }),
      env,
    });

    await vi.advanceTimersByTimeAsync(5_000);
    inFlightController.abort();
    const inFlightRes = await inFlightPromise;

    expect(inFlightRes.status).toBe(499);
    expect(inFlightRes.headers.get("Content-Type")).toBe(
      "application/json; charset=utf-8"
    );
    expect(inFlightRes.headers.get("Cache-Control")).toBe("no-store");
    await expect(inFlightRes.json()).resolves.toEqual({
      detail: "Request cancelled",
    });
  });

  it("does not apply the 35s timeout to GET SSE requests", async () => {
    vi.useFakeTimers();
    const env: McpProxyEnv = { JACKETT_API_URL: "https://backend.example.com" };

    let resolveUpstream!: (res: Response) => void;
    let capturedSignal: AbortSignal | null | undefined;
    const fetchMock = createFetchMock((_url, init) => {
      capturedSignal = init?.signal;
      return new Promise<Response>((resolve) => {
        resolveUpstream = resolve;
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const clientController = new AbortController();
    const request = new Request("https://ui.example.com/mcp", {
      method: "GET",
      headers: { Accept: "text/event-stream" },
      signal: clientController.signal,
    });
    const responsePromise = onRequest({ request, env });

    await vi.advanceTimersByTimeAsync(MCP_PROXY_TIMEOUT_MS * 3);
    expect(capturedSignal).toBe(request.signal);
    expect(capturedSignal?.aborted).toBe(false);

    resolveUpstream(
      new Response("event: ping\ndata: {}\n\n", {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      })
    );
    const res = await responsePromise;
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-cache, no-transform");
  });

  it("cancels upstreamResponse.body before returning HTTP 502 on unexpected 3xx redirects", async () => {
    const cancelSpy = vi.fn().mockResolvedValue(undefined);
    const fakeBody = new ReadableStream<Uint8Array>({
      cancel: cancelSpy,
    });

    vi.stubGlobal(
      "fetch",
      createFetchMock(
        () =>
          new Response(fakeBody, {
            status: 307,
            headers: { Location: "https://internal.local/mcp" },
          })
      )
    );

    const res = await onRequest({
      request: new Request("https://ui.example.com/mcp", { method: "POST" }),
      env: { JACKETT_API_URL: "https://backend.example.com" },
    });

    expect(res.status).toBe(502);
    expect(res.headers.get("Content-Type")).toBe(
      "application/json; charset=utf-8"
    );
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    await expect(res.json()).resolves.toEqual({
      detail: "Upstream MCP server returned an unexpected redirect",
    });
    expect(cancelSpy).toHaveBeenCalledTimes(1);
  });
});
