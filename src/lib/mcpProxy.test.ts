import { afterEach, describe, expect, it, vi } from "vitest";

import { type McpProxyEnv, onRequest } from "../../functions/mcp";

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
});
