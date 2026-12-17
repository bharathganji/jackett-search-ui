import { afterEach, describe, expect, it, vi } from "vitest";

import { getApiBaseUrl, getApiHeaders, parseApiError } from "./api";

describe("api helpers", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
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
    });
  });
});
