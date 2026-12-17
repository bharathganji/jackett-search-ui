import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useIndexers } from "./useIndexers";

describe("useIndexers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("loads indexers on mount without client-side Authorization headers and supports refresh=true", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
            total: 1,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            indexers: [
              { id: "1337x", site_link: "https://1337x.to" },
              { id: "yts", site_link: "https://yts.mx" },
            ],
            total: 2,
          }),
          { status: 200 }
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useIndexers());

    await waitFor(() => expect(result.current.indexers).toHaveLength(1));
    expect(fetchMock.mock.calls[0]?.[0]).toBe(
      "https://api.example.com/indexers"
    );
    const firstHeaders = (fetchMock.mock.calls[0]?.[1] as RequestInit)
      .headers as Record<string, string>;
    expect(firstHeaders.Authorization).toBeUndefined();

    await act(async () => {
      await result.current.refetch(true);
    });

    expect(fetchMock.mock.calls[1]?.[0]).toBe(
      "https://api.example.com/indexers?refresh=true"
    );
    expect(result.current.indexers).toHaveLength(2);
  });

  it("defaults to same-origin /api/indexers when VITE_JACKETT_API_URL is unset", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ indexers: [], total: 0 }), {
        status: 200,
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    renderHook(() => useIndexers());

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/indexers");
  });

  it("preserves previously loaded indexers and surfaces FastAPI detail on refresh error", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            indexers: [{ id: "1337x", site_link: "https://1337x.to" }],
            total: 1,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ detail: "Jackett backend unreachable" }),
          {
            status: 502,
          }
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useIndexers());
    await waitFor(() => expect(result.current.indexers).toHaveLength(1));

    await act(async () => {
      await result.current.refetch(true);
    });

    expect(result.current.indexers).toHaveLength(1);
    expect(result.current.error).toBe("Jackett backend unreachable");
    errSpy.mockRestore();
  });

  it("surfaces HTTP 401 authentication errors clearly", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: "Invalid credentials" }), {
          status: 401,
        })
      )
    );

    const { result } = renderHook(() => useIndexers());
    await waitFor(() =>
      expect(result.current.error).toContain("Authentication failed (401)")
    );
    errSpy.mockRestore();
  });
});
