import { afterEach, describe, expect, it, vi } from "vitest";

import { getApiBaseUrl, getApiHeaders, parseApiError } from "./apiClient";

describe("apiClient", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("defaults API base URL to /api and trims trailing slashes", () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "");
    expect(getApiBaseUrl()).toBe("/api");

    vi.stubEnv("VITE_JACKETT_API_URL", " https://api.example.com/v1/// ");
    expect(getApiBaseUrl()).toBe("https://api.example.com/v1");
  });

  it("returns a shallow copy of extra headers", () => {
    const input = { Accept: "application/json" };
    const headers = getApiHeaders(input);
    expect(headers).toEqual({ Accept: "application/json" });
    expect(headers).not.toBe(input);
    expect(getApiHeaders()).toEqual({});
  });

  it("parses JSON detail, validation arrays, plain text, and status fallbacks", async () => {
    expect(
      await parseApiError(
        new Response(JSON.stringify({ detail: "Invalid query" }), {
          status: 400,
        })
      )
    ).toBe("Invalid query");

    expect(
      await parseApiError(
        new Response(
          JSON.stringify({
            detail: [{ msg: "field required" }, "extra error"],
          }),
          { status: 422 }
        )
      )
    ).toBe("field required; extra error");

    expect(
      await parseApiError(
        new Response("<!doctype html><html><body>502</body></html>", {
          status: 502,
          headers: { "Content-Type": "text/html" },
        })
      )
    ).toBe("Bad gateway (502): Upstream API service is unreachable");

    expect(await parseApiError(new Response("", { status: 401 }))).toBe(
      "Authentication failed (401): Invalid or missing API token"
    );
  });
});
