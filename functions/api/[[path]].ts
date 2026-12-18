/**
 * Cloudflare Pages Function proxying allowlisted Jackett API routes and injecting
 * the server-side APP_AUTH_TOKEN Bearer credential so secrets never enter client bundles.
 *
 * Enforces Cloudflare Access JWT verification via Web Crypto JWKS and strict
 * same-origin / JSON Content-Type checks on all state-changing POST routes.
 */

export interface ProxyEnv {
  JACKETT_API_URL?: string;
  APP_AUTH_TOKEN?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
}

export interface ProxyContext {
  request: Request;
  env: ProxyEnv;
  params: {
    path?: string | string[];
  };
}

interface JwtHeader {
  alg?: unknown;
  kid?: unknown;
  typ?: unknown;
}

interface JwtPayload {
  iss?: unknown;
  aud?: unknown;
  exp?: unknown;
  nbf?: unknown;
  iat?: unknown;
  sub?: unknown;
}

interface JwksResponse {
  keys?: JsonWebKey[];
}

interface CachedJwks {
  keys: Map<string, CryptoKey>;
  fetchedAt: number;
}

const JWKS_CACHE_TTL_MS = 5 * 60 * 1000;
const CLOCK_SKEW_SECONDS = 60;
const jwksCache = new Map<string, CachedJwks>();

export function _resetJwksCacheForTests(): void {
  jwksCache.clear();
}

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

function normalizeTeamDomain(raw: string | undefined): string {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return "";
  const withoutScheme = trimmed
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
  if (!withoutScheme || /[\s/\\]/.test(withoutScheme)) {
    return "";
  }
  return withoutScheme.toLowerCase();
}

function decodeBase64Url(input: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(input)) {
    return null;
  }
  const padded = input.padEnd(Math.ceil(input.length / 4) * 4, "=");
  const base64 = padded.replace(/-/g, "+").replace(/_/g, "/");
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function decodeJwtJsonPart<T>(segment: string): T | null {
  const bytes = decodeBase64Url(segment);
  if (!bytes) return null;
  try {
    const decoded = new TextDecoder().decode(bytes);
    const parsed: unknown = JSON.parse(decoded);
    if (typeof parsed !== "object" || parsed === null) {
      return null;
    }
    return parsed as T;
  } catch {
    return null;
  }
}

function extractAccessJwt(request: Request): string | null {
  const headerToken = request.headers.get("Cf-Access-Jwt-Assertion")?.trim();
  if (headerToken) {
    return headerToken;
  }

  const cookieHeader = request.headers.get("Cookie");
  if (!cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex <= 0) continue;
    const name = part.slice(0, eqIndex).trim();
    if (name === "CF_Authorization") {
      const value = part.slice(eqIndex + 1).trim();
      return value || null;
    }
  }

  return null;
}

async function fetchJwksKeys(
  teamDomain: string
): Promise<Map<string, CryptoKey>> {
  const certsUrl = `https://${teamDomain}/cdn-cgi/access/certs`;
  const response = await fetch(certsUrl, {
    method: "GET",
    headers: { Accept: "application/json" },
    redirect: "manual",
  });

  if (!response.ok) {
    throw new Error(
      `Failed to fetch Cloudflare Access JWKS (${response.status})`
    );
  }

  const data = (await response.json()) as JwksResponse;
  const keys = new Map<string, CryptoKey>();

  if (Array.isArray(data.keys)) {
    for (const jwk of data.keys) {
      const kid = (jwk as JsonWebKey & { kid?: unknown }).kid;
      if (typeof kid !== "string" || !kid) continue;
      if (jwk.kty !== "RSA") continue;
      try {
        const cryptoKey = await crypto.subtle.importKey(
          "jwk",
          jwk,
          { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
          false,
          ["verify"]
        );
        keys.set(kid, cryptoKey);
      } catch {
        // Ignore unsupported or malformed individual JWKs
      }
    }
  }

  jwksCache.set(teamDomain, { keys, fetchedAt: Date.now() });
  return keys;
}

async function getVerificationKey(
  teamDomain: string,
  kid: string
): Promise<CryptoKey | null> {
  const now = Date.now();
  const cached = jwksCache.get(teamDomain);
  const cacheFresh =
    cached !== undefined && now - cached.fetchedAt < JWKS_CACHE_TTL_MS;

  if (cacheFresh) {
    const existingKey = cached.keys.get(kid);
    if (existingKey) {
      return existingKey;
    }
  }

  // Fetch (or refresh once on unknown kid / stale cache)
  const freshKeys = await fetchJwksKeys(teamDomain);
  return freshKeys.get(kid) ?? null;
}

async function verifyCloudflareAccessJwt(
  token: string,
  teamDomain: string,
  expectedAud: string
): Promise<boolean> {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return false;
  }

  const [encodedHeader, encodedPayload, encodedSignature] = parts;
  if (!encodedHeader || !encodedPayload || !encodedSignature) {
    return false;
  }

  const header = decodeJwtJsonPart<JwtHeader>(encodedHeader);
  const payload = decodeJwtJsonPart<JwtPayload>(encodedPayload);
  const signatureBytes = decodeBase64Url(encodedSignature);
  if (!header || !payload || !signatureBytes) {
    return false;
  }

  if (header.alg !== "RS256") {
    return false;
  }
  if (typeof header.kid !== "string" || !header.kid.trim()) {
    return false;
  }

  const expectedIssuer = `https://${teamDomain}`;
  if (payload.iss !== expectedIssuer) {
    return false;
  }

  const audMatches =
    typeof payload.aud === "string"
      ? payload.aud === expectedAud
      : Array.isArray(payload.aud) &&
        payload.aud.some((entry) => entry === expectedAud);
  if (!audMatches) {
    return false;
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (
    typeof payload.exp !== "number" ||
    !Number.isFinite(payload.exp) ||
    nowSeconds > payload.exp + CLOCK_SKEW_SECONDS
  ) {
    return false;
  }

  if (payload.nbf !== undefined) {
    if (
      typeof payload.nbf !== "number" ||
      !Number.isFinite(payload.nbf) ||
      nowSeconds + CLOCK_SKEW_SECONDS < payload.nbf
    ) {
      return false;
    }
  }

  let key: CryptoKey | null;
  try {
    key = await getVerificationKey(teamDomain, header.kid);
  } catch {
    return false;
  }

  if (!key) {
    return false;
  }

  const signingInput = new TextEncoder().encode(
    `${encodedHeader}.${encodedPayload}`
  );
  try {
    return await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      signatureBytes.buffer as ArrayBuffer,
      signingInput
    );
  } catch {
    return false;
  }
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
  const teamDomain = normalizeTeamDomain(env.CF_ACCESS_TEAM_DOMAIN);
  const accessAud = (env.CF_ACCESS_AUD ?? "").trim();

  if (!upstreamBase || !authToken || !teamDomain || !accessAud) {
    return jsonError(
      503,
      "API proxy is not configured: JACKETT_API_URL, APP_AUTH_TOKEN, CF_ACCESS_TEAM_DOMAIN, and CF_ACCESS_AUD must be set on the server"
    );
  }

  const accessJwt = extractAccessJwt(request);
  if (!accessJwt) {
    return jsonError(401, "Authentication required");
  }

  const isAuthenticated = await verifyCloudflareAccessJwt(
    accessJwt,
    teamDomain,
    accessAud
  );
  if (!isAuthenticated) {
    return jsonError(401, "Invalid or expired authentication token");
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

  const init: RequestInit = {
    method,
    headers: upstreamHeaders,
    redirect: "manual",
    signal: request.signal,
  };

  if (init.method === "POST") {
    init.body = request.body;
  }

  let upstreamResponse: Response;
  try {
    upstreamResponse = await fetch(upstreamUrl.toString(), init);
  } catch (error) {
    if (request.signal?.aborted || isAbortError(error)) {
      return jsonError(499, "Request cancelled");
    }
    return jsonError(502, "API proxy could not reach upstream service");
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
