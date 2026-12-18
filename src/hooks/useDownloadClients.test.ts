import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useDownloadClients } from "./useDownloadClients";

describe("useDownloadClients", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("sanitizes corrupted prefs in localStorage and falls back to default client", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    window.localStorage.setItem(
      "jackett-download-client-prefs",
      JSON.stringify({
        clientId: 12345,
        category: ["bad"],
        paused: "yes",
        tags: "not-an-array",
        savePath: 99,
      })
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              clients: [
                {
                  id: "qbit",
                  name: "qBittorrent",
                  type: "qbittorrent",
                  supports_categories: true,
                  supports_paused: true,
                  supports_tags: true,
                  supports_save_path: true,
                },
              ],
              default_client_id: "qbit",
            }),
            { status: 200 }
          )
      )
    );

    const { result } = renderHook(() => useDownloadClients());

    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.selectedClientId).toBe("qbit");
    expect(result.current.persistedClientId).toBe("");
    expect(result.current.category).toBe("");
    expect(result.current.savePath).toBe("");
  });

  it("falls back to default client when persistedClientId is stale", async () => {
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    window.localStorage.setItem(
      "jackett-download-client-prefs",
      JSON.stringify({
        clientId: "removed-client",
        category: "movies",
        paused: null,
        tags: null,
        savePath: "",
      })
    );

    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              clients: [
                {
                  id: "transmission",
                  name: "Transmission",
                  type: "transmission",
                  supports_categories: false,
                  supports_paused: true,
                  supports_tags: false,
                  supports_save_path: true,
                },
              ],
              default_client_id: "transmission",
            }),
            { status: 200 }
          )
      )
    );

    const { result } = renderHook(() => useDownloadClients());
    await waitFor(() => expect(result.current.status).toBe("ready"));
    expect(result.current.persistedClientId).toBe("removed-client");
    expect(result.current.selectedClientId).toBe("transmission");
  });
});
