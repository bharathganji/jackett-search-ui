/**
 * Cloudflare Pages Function proxying Streamable HTTP MCP traffic on `/mcp`
 * and `/mcp/` to `${JACKETT_API_URL}/mcp`.
 *
 * Intentionally unauthenticated at the edge: never reads or injects
 * `APP_AUTH_TOKEN` and never forwards caller `Cookie` or `Authorization`
 * headers to the upstream backend.
 */

export interface McpProxyEnv {
  JACKETT_API_URL?: string;
}

export interface McpProxyContext {
  request: Request;
  env: McpProxyEnv;
}

export const MCP_PROXY_TIMEOUT_MS = 35_000;

const ALLOWED_METHODS = new Set(["GET", "POST", "DELETE", "OPTIONS"]);
const ALLOW_HEADER_VALUE = "GET, POST, DELETE, OPTIONS";

const FORWARDED_REQUEST_HEADERS = [
  "Accept",
  "CF-Connecting-IP",
  "Origin",
  "Mcp-Session-Id",
  "MCP-Protocol-Version",
  "Last-Event-ID",
  "Access-Control-Request-Method",
  "Access-Control-Request-Headers",
] as const;

const POST_ONLY_REQUEST_HEADERS = ["Content-Type", "Content-Length"] as const;

const FORWARDED_RESPONSE_HEADERS = [
  "Content-Type",
  "Mcp-Session-Id",
  "Retry-After",
  "Allow",
  "Vary",
  "Access-Control-Allow-Origin",
  "Access-Control-Allow-Methods",
  "Access-Control-Allow-Headers",
  "Access-Control-Expose-Headers",
  "Access-Control-Allow-Credentials",
  "Access-Control-Max-Age",
] as const;

const BASELINE_SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
};

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

function jsonError(
  status: number,
  detail: string,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify({ detail }), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...BASELINE_SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

function copyNonEmptyHeaders(
  source: Headers,
  target: Headers,
  headerNames: readonly string[]
): void {
  for (const headerName of headerNames) {
    const value = source.get(headerName);
    if (value !== null && value.trim() !== "") {
      target.set(headerName, value);
    }
  }
}

function buildUpstreamHeaders(request: Request, method: string): Headers {
  const upstreamHeaders = new Headers();
  copyNonEmptyHeaders(
    request.headers,
    upstreamHeaders,
    FORWARDED_REQUEST_HEADERS
  );
  if (method === "POST") {
    copyNonEmptyHeaders(
      request.headers,
      upstreamHeaders,
      POST_ONLY_REQUEST_HEADERS
    );
  }
  return upstreamHeaders;
}

function buildResponseHeaders(upstreamResponse: Response): Headers {
  const responseHeaders = new Headers();
  for (const headerName of FORWARDED_RESPONSE_HEADERS) {
    const value = upstreamResponse.headers.get(headerName);
    if (value !== null) {
      responseHeaders.set(headerName, value);
    }
  }

  for (const [headerName, defaultValue] of Object.entries(
    BASELINE_SECURITY_HEADERS
  )) {
    responseHeaders.set(
      headerName,
      upstreamResponse.headers.get(headerName) ?? defaultValue
    );
  }

  const upstreamContentType = upstreamResponse.headers.get("Content-Type");
  const isEventStream = upstreamContentType
    ?.toLowerCase()
    .includes("text/event-stream");

  if (isEventStream) {
    responseHeaders.set("Cache-Control", "no-cache, no-transform");
    responseHeaders.set("X-Accel-Buffering", "no");
  } else {
    const cacheControl = upstreamResponse.headers.get("Cache-Control");
    responseHeaders.set("Cache-Control", cacheControl ?? "no-store");
  }

  return responseHeaders;
}

export async function onRequest(context: McpProxyContext): Promise<Response> {
  const { request, env } = context;

  const upstreamBase = (env.JACKETT_API_URL ?? "").trim().replace(/\/+$/, "");
  if (!upstreamBase) {
    return jsonError(
      503,
      "MCP proxy is not configured: JACKETT_API_URL must be set on the server"
    );
  }

  const method = request.method.toUpperCase();
  if (!ALLOWED_METHODS.has(method)) {
    return jsonError(405, "Method not allowed", {
      Allow: ALLOW_HEADER_VALUE,
    });
  }

  let upstreamUrl: URL;
  try {
    const incomingUrl = new URL(request.url);
    upstreamUrl = new URL(`${upstreamBase}/mcp${incomingUrl.search}`);
    if (upstreamUrl.protocol !== "http:" && upstreamUrl.protocol !== "https:") {
      return jsonError(503, "MCP proxy upstream URL is invalid");
    }
  } catch {
    return jsonError(503, "MCP proxy upstream URL is invalid");
  }

  const shouldApplyTimeout = method !== "GET";
  const proxyController = shouldApplyTimeout ? new AbortController() : null;
  let timedOut = false;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const onClientAbort = () => {
    proxyController?.abort();
  };

  if (proxyController) {
    if (request.signal?.aborted) {
      return jsonError(499, "Request cancelled");
    }
    request.signal?.addEventListener("abort", onClientAbort, { once: true });
    timeoutId = setTimeout(() => {
      timedOut = true;
      proxyController.abort();
    }, MCP_PROXY_TIMEOUT_MS);
  }

  const init: RequestInit = {
    method,
    headers: buildUpstreamHeaders(request, method),
    redirect: "manual",
    signal: proxyController ? proxyController.signal : request.signal,
  };

  if (method === "POST") {
    init.body = request.body;
  }

  let upstreamResponse: Response;
  try {
    upstreamResponse = await fetch(upstreamUrl.toString(), init);
  } catch (error) {
    if (timedOut && !request.signal?.aborted) {
      return jsonError(
        504,
        "Gateway timeout: Upstream MCP server took too long to respond"
      );
    }
    if (request.signal?.aborted || isAbortError(error)) {
      return jsonError(499, "Request cancelled");
    }
    return jsonError(502, "MCP proxy could not reach upstream service");
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
    if (proxyController) {
      request.signal?.removeEventListener("abort", onClientAbort);
    }
  }

  if (upstreamResponse.status >= 300 && upstreamResponse.status < 400) {
    void upstreamResponse.body?.cancel?.();
    return jsonError(
      502,
      "Upstream MCP server returned an unexpected redirect"
    );
  }

  const responseHeaders = buildResponseHeaders(upstreamResponse);

  if (upstreamResponse.status === 204) {
    void upstreamResponse.body?.cancel?.();
    return new Response(null, {
      status: 204,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders,
    });
  }

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  });
}
