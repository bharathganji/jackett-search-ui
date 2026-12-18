/**
 * Cloudflare Pages Function proxying allowlisted Jackett API routes and injecting
 * the server-side APP_AUTH_TOKEN Bearer credential so secrets never enter client bundles.
 *
 * Enforces strict route allowlisting and same-origin / JSON Content-Type checks on
 * all state-changing POST routes.
 */

export interface ProxyEnv {
  JACKETT_API_URL?: string;
  APP_AUTH_TOKEN?: string;
}

export interface ProxyContext {
  request: Request;
  env: ProxyEnv;
  params: {
    path?: string | string[];
  };
}

const BASELINE_SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
};

export const NON_SSE_PROXY_TIMEOUT_MS = 35_000;

function isSseSearchPath(upstreamPath: string): boolean {
  return upstreamPath === "/search" || upstreamPath.startsWith("/search/");
}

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

function validatePostOriginAndContentType(
  request: Request,
  incomingUrl: URL
): { status: number; detail: string } | null {
  const originHeader = request.headers.get("Origin")?.trim();
  if (!originHeader || originHeader !== incomingUrl.origin) {
    return { status: 403, detail: "Cross-origin POST requests are forbidden" };
  }

  const secFetchSite = request.headers.get("Sec-Fetch-Site")?.trim();
  if (secFetchSite && secFetchSite.toLowerCase() !== "same-origin") {
    return { status: 403, detail: "Cross-site POST requests are forbidden" };
  }

  const contentType = request.headers.get("Content-Type");
  const mediaType = contentType?.split(";")[0]?.trim().toLowerCase() ?? "";
  if (mediaType !== "application/json") {
    return {
      status: 415,
      detail: "Unsupported Media Type: expected application/json",
    };
  }

  return null;
}

const INDEXER_ID_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;

function resolveAllowlistedUpstreamPath(
  pathParam: string | string[] | undefined,
  method: string
):
  | { upstreamPath: string }
  | { status: number; detail: string; allow?: string } {
  const segments = Array.isArray(pathParam)
    ? pathParam.filter((segment) => segment.length > 0)
    : typeof pathParam === "string" && pathParam.length > 0
      ? pathParam.split("/").filter((segment) => segment.length > 0)
      : [];

  if (segments.some((segment) => segment === "." || segment === "..")) {
    return { status: 404, detail: "Not found" };
  }

  // GET /api/indexers -> /indexers
  if (segments.length === 1 && segments[0] === "indexers") {
    if (method !== "GET") {
      return { status: 405, detail: "Method not allowed", allow: "GET" };
    }
    return { upstreamPath: "/indexers" };
  }

  // POST /api/indexers/:indexer_id/test -> /indexers/:indexer_id/test
  if (
    segments.length === 3 &&
    segments[0] === "indexers" &&
    segments[2] === "test"
  ) {
    const indexerId = segments[1] ?? "";
    if (!INDEXER_ID_PATTERN.test(indexerId)) {
      return { status: 400, detail: "Invalid indexer ID" };
    }
    if (method !== "POST") {
      return { status: 405, detail: "Method not allowed", allow: "POST" };
    }
    return {
      upstreamPath: `/indexers/${encodeURIComponent(indexerId)}/test`,
    };
  }

  // GET /api/search -> /search
  if (segments.length === 1 && segments[0] === "search") {
    if (method !== "GET") {
      return { status: 405, detail: "Method not allowed", allow: "GET" };
    }
    return { upstreamPath: "/search" };
  }

  // POST /api/search/multiple -> /search/multiple
  if (
    segments.length === 2 &&
    segments[0] === "search" &&
    segments[1] === "multiple"
  ) {
    if (method !== "POST") {
      return { status: 405, detail: "Method not allowed", allow: "POST" };
    }
    return { upstreamPath: "/search/multiple" };
  }

  // GET /api/downloads/clients -> /downloads/clients
  if (
    segments.length === 2 &&
    segments[0] === "downloads" &&
    segments[1] === "clients"
  ) {
    if (method !== "GET") {
      return { status: 405, detail: "Method not allowed", allow: "GET" };
    }
    return { upstreamPath: "/downloads/clients" };
  }

  // POST /api/downloads/send -> /downloads/send
  if (
    segments.length === 2 &&
    segments[0] === "downloads" &&
    segments[1] === "send"
  ) {
    if (method !== "POST") {
      return { status: 405, detail: "Method not allowed", allow: "POST" };
    }
    return { upstreamPath: "/downloads/send" };
  }

  // GET /api/downloads/torrent -> /downloads/torrent
  if (
    segments.length === 2 &&
    segments[0] === "downloads" &&
    segments[1] === "torrent"
  ) {
    if (method !== "GET") {
      return { status: 405, detail: "Method not allowed", allow: "GET" };
    }
    return { upstreamPath: "/downloads/torrent" };
  }

  // GET /api/downloads/torrent/inspect -> /downloads/torrent/inspect
  if (
    segments.length === 3 &&
    segments[0] === "downloads" &&
    segments[1] === "torrent" &&
    segments[2] === "inspect"
  ) {
    if (method !== "GET") {
      return { status: 405, detail: "Method not allowed", allow: "GET" };
    }
    return { upstreamPath: "/downloads/torrent/inspect" };
  }

  // GET /api/downloads/torrents -> /downloads/torrents
  if (
    segments.length === 2 &&
    segments[0] === "downloads" &&
    segments[1] === "torrents"
  ) {
    if (method !== "GET") {
      return { status: 405, detail: "Method not allowed", allow: "GET" };
    }
    return { upstreamPath: "/downloads/torrents" };
  }

  // POST /api/downloads/torrents/action -> /downloads/torrents/action
  if (
    segments.length === 3 &&
    segments[0] === "downloads" &&
    segments[1] === "torrents" &&
    segments[2] === "action"
  ) {
    if (method !== "POST") {
      return { status: 405, detail: "Method not allowed", allow: "POST" };
    }
    return { upstreamPath: "/downloads/torrents/action" };
  }

  // POST /api/downloads/speed-limit -> /downloads/speed-limit
  if (
    segments.length === 2 &&
    segments[0] === "downloads" &&
    segments[1] === "speed-limit"
  ) {
    if (method !== "POST") {
      return { status: 405, detail: "Method not allowed", allow: "POST" };
    }
    return { upstreamPath: "/downloads/speed-limit" };
  }

  // GET /api/search/:indexer_id -> /search/:indexer_id
  if (segments.length === 2 && segments[0] === "search" && segments[1]) {
    if (method !== "GET") {
      return { status: 405, detail: "Method not allowed", allow: "GET" };
    }
    return { upstreamPath: `/search/${encodeURIComponent(segments[1])}` };
  }

  return { status: 404, detail: "Not found" };
}

export async function onRequest(context: ProxyContext): Promise<Response> {
  const { request, env, params } = context;

  const upstreamBase = (env.JACKETT_API_URL ?? "").trim().replace(/\/+$/, "");
  const authToken = (env.APP_AUTH_TOKEN ?? "").trim();

  if (!upstreamBase || !authToken) {
    return jsonError(
      503,
      "API proxy is not configured: JACKETT_API_URL and APP_AUTH_TOKEN must be set on the server"
    );
  }

  const method = request.method.toUpperCase();
  const route = resolveAllowlistedUpstreamPath(params.path, method);
  if ("status" in route) {
    return jsonError(
      route.status,
      route.detail,
      route.allow ? { Allow: route.allow } : undefined
    );
  }

  let incomingUrl: URL;
  let upstreamUrl: URL;
  try {
    incomingUrl = new URL(request.url);
    upstreamUrl = new URL(
      `${upstreamBase}${route.upstreamPath}${incomingUrl.search}`
    );
  } catch {
    return jsonError(503, "API proxy upstream URL is invalid");
  }

  if (method === "POST") {
    const postError = validatePostOriginAndContentType(request, incomingUrl);
    if (postError) {
      return jsonError(postError.status, postError.detail);
    }
  }

  const upstreamHeaders = new Headers();
  upstreamHeaders.set("Authorization", `Bearer ${authToken}`);

  const accept = request.headers.get("Accept");
  if (accept) {
    upstreamHeaders.set("Accept", accept);
  }

  const contentType = request.headers.get("Content-Type");
  if (contentType && method === "POST") {
    upstreamHeaders.set("Content-Type", contentType);
  }

  const isSseRoute = isSseSearchPath(route.upstreamPath);
  const proxyController = isSseRoute ? null : new AbortController();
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
    }, NON_SSE_PROXY_TIMEOUT_MS);
  }

  const init: RequestInit = {
    method,
    headers: upstreamHeaders,
    redirect: "manual",
    signal: proxyController ? proxyController.signal : request.signal,
  };

  if (init.method === "POST") {
    init.body = request.body;
  }

  let upstreamResponse: Response;
  try {
    upstreamResponse = await fetch(upstreamUrl.toString(), init);
  } catch (error) {
    if (timedOut && !request.signal?.aborted) {
      return jsonError(
        504,
        "Gateway timeout: Upstream API took too long to respond"
      );
    }
    if (request.signal?.aborted || isAbortError(error)) {
      return jsonError(499, "Request cancelled");
    }
    return jsonError(502, "API proxy could not reach upstream service");
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
    if (proxyController) {
      request.signal?.removeEventListener("abort", onClientAbort);
    }
  }

  if (upstreamResponse.status >= 300 && upstreamResponse.status < 400) {
    const location = upstreamResponse.headers.get("Location")?.trim();
    if (
      route.upstreamPath === "/downloads/torrent" &&
      upstreamResponse.status === 302 &&
      location &&
      location.toLowerCase().startsWith("magnet:")
    ) {
      const redirectHeaders = new Headers();
      redirectHeaders.set("Location", location);
      for (const [headerName, defaultValue] of Object.entries(
        BASELINE_SECURITY_HEADERS
      )) {
        redirectHeaders.set(
          headerName,
          upstreamResponse.headers.get(headerName) ?? defaultValue
        );
      }
      const cacheControl = upstreamResponse.headers.get("Cache-Control");
      redirectHeaders.set("Cache-Control", cacheControl ?? "no-store");
      return new Response(null, {
        status: 302,
        statusText: upstreamResponse.statusText,
        headers: redirectHeaders,
      });
    }
    return jsonError(502, "Upstream API returned an unexpected redirect");
  }

  const responseHeaders = new Headers();
  const upstreamContentType = upstreamResponse.headers.get("Content-Type");
  if (upstreamContentType) {
    responseHeaders.set("Content-Type", upstreamContentType);
  }

  const contentDisposition = upstreamResponse.headers.get(
    "Content-Disposition"
  );
  if (contentDisposition) {
    responseHeaders.set("Content-Disposition", contentDisposition);
  }

  const contentLength = upstreamResponse.headers.get("Content-Length");
  if (contentLength) {
    responseHeaders.set("Content-Length", contentLength);
  }

  const retryAfter = upstreamResponse.headers.get("Retry-After");
  if (retryAfter) {
    responseHeaders.set("Retry-After", retryAfter);
  }

  for (const [headerName, defaultValue] of Object.entries(
    BASELINE_SECURITY_HEADERS
  )) {
    responseHeaders.set(
      headerName,
      upstreamResponse.headers.get(headerName) ?? defaultValue
    );
  }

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

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  });
}
