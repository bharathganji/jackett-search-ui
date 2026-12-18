import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useIndexers } from "./useIndexers";

describe("useIndexers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("sets hasLoaded after initial fetch, keeps indexers reference stable across updateIndexerFromTest, and resets healthOverrides on refetch", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            indexers: [
              { id: "1337x", title: "1337x", site_link: "https://1337x.to" },
              { id: "nyaa", title: "Nyaa", site_link: "https://nyaa.si" },
            ],
            total: 2,
          }),
          { status: 200 }
        )
    );
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useIndexers());
    await waitFor(() => expect(result.current.hasLoaded).toBe(true));

    const initialIndexersRef = result.current.indexers;
    expect(initialIndexersRef).toHaveLength(2);
    expect(result.current.healthOverrides).toEqual({});

    act(() => {
      result.current.updateIndexerFromTest({
        id: "1337x",
        status: "error",
        latency_ms: 420,
        error: "Cloudflare challenge",
        circuit_state: "open",
        cooldown_remaining_s: 60,
        consecutive_failures: 3,
      });
    });

    // indexers array reference must NOT change when healthOverrides updates
    expect(result.current.indexers).toBe(initialIndexersRef);
    expect(result.current.healthOverrides["1337x"]).toMatchObject({
      circuit_state: "open",
      consecutive_failures: 3,
      last_error: "Cloudflare challenge",
    });

    await act(async () => {
      await result.current.refetch(true);
    });
    expect(result.current.healthOverrides).toEqual({});
  });
});
