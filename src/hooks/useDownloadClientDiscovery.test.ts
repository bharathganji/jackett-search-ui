import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  INITIAL_DISCOVERY_RETRY_DELAY_MS,
  MAX_DISCOVERY_RETRIES,
  MAX_DISCOVERY_RETRY_DELAY_MS,
  getDiscoveryRetryDelayMs,
  useDownloadClientDiscovery,
} from "./useDownloadClientDiscovery";

function setDocumentHidden(hidden: boolean) {
  Object.defineProperty(document, "hidden", {
    configurable: true,
    value: hidden,
  });
}

function makeOkClientsResponse() {
  return new Response(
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
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
}

describe("useDownloadClientDiscovery", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("VITE_JACKETT_API_URL", "https://api.example.com");
    setDocumentHidden(false);
  });

  afterEach(() => {
    setDocumentHidden(false);
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("computes bounded exponential backoff delays", () => {
    expect(getDiscoveryRetryDelayMs(1)).toBe(INITIAL_DISCOVERY_RETRY_DELAY_MS);
    expect(getDiscoveryRetryDelayMs(2)).toBe(
      INITIAL_DISCOVERY_RETRY_DELAY_MS * 2
    );
    expect(getDiscoveryRetryDelayMs(10)).toBe(MAX_DISCOVERY_RETRY_DELAY_MS);
  });

  it("retries initial discovery failures with bounded exponential backoff until recovery", async () => {
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        if (calls < 3) {
          return new Response(JSON.stringify({ detail: "Backend starting" }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          });
        }
        return makeOkClientsResponse();
      })
    );

    const { result } = renderHook(() => useDownloadClientDiscovery());

    await act(async () => {
      await Promise.resolve();
    });
    expect(calls).toBe(1);
    expect(result.current.status).toBe("error");
    expect(result.current.error).toContain("Backend starting");

    // Retry 1 after 2s fails
    await act(async () => {
      await vi.advanceTimersByTimeAsync(INITIAL_DISCOVERY_RETRY_DELAY_MS);
    });
    expect(calls).toBe(2);
    expect(result.current.status).toBe("error");

    // Retry 2 after 4s succeeds
    await act(async () => {
      await vi.advanceTimersByTimeAsync(INITIAL_DISCOVERY_RETRY_DELAY_MS * 2);
    });
    expect(calls).toBe(3);
    expect(result.current.status).toBe("ready");
    expect(result.current.error).toBeNull();
    expect(result.current.clients).toHaveLength(1);
  });

  it("stops automatic retries after MAX_DISCOVERY_RETRIES", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ detail: "Offline" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        })
    );
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useDownloadClientDiscovery());
    await act(async () => {
      await Promise.resolve();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    for (let i = 1; i <= MAX_DISCOVERY_RETRIES + 2; i++) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(MAX_DISCOVERY_RETRY_DELAY_MS);
      });
    }

    // 1 initial attempt + MAX_DISCOVERY_RETRIES automatic retries
    expect(fetchMock).toHaveBeenCalledTimes(1 + MAX_DISCOVERY_RETRIES);
    expect(result.current.status).toBe("error");
  });

  it("pauses automatic retries while document is hidden and resumes on visibilitychange", async () => {
    setDocumentHidden(true);
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        if (calls === 1) {
          return new Response(JSON.stringify({ detail: "Offline" }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          });
        }
        return makeOkClientsResponse();
      })
    );

    const { result } = renderHook(() => useDownloadClientDiscovery());
    await act(async () => {
      await Promise.resolve();
    });
    expect(calls).toBe(1);
    expect(result.current.status).toBe("error");

    // Advance well past retry delay while hidden — no retry should run
    await act(async () => {
      await vi.advanceTimersByTimeAsync(MAX_DISCOVERY_RETRY_DELAY_MS * 2);
    });
    expect(calls).toBe(1);

    // Tab becomes visible -> retry runs and recovers
    setDocumentHidden(false);
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
      await Promise.resolve();
    });
    expect(calls).toBe(2);
    expect(result.current.status).toBe("ready");
  });

  it("cancels scheduled retry timer on manual refreshClients and on unmount", async () => {
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls += 1;
        if (calls === 1) {
          return new Response(JSON.stringify({ detail: "Offline" }), {
            status: 503,
            headers: { "Content-Type": "application/json" },
          });
        }
        return makeOkClientsResponse();
      })
    );

    const { result, unmount } = renderHook(() => useDownloadClientDiscovery());
    await act(async () => {
      await Promise.resolve();
    });
    expect(calls).toBe(1);

    // Manual refresh cancels pending timer and recovers immediately
    await act(async () => {
      await result.current.refreshClients();
    });
    expect(calls).toBe(2);
    expect(result.current.status).toBe("ready");

    // Advancing timers does not trigger stale scheduled retry
    await act(async () => {
      await vi.advanceTimersByTimeAsync(MAX_DISCOVERY_RETRY_DELAY_MS);
    });
    expect(calls).toBe(2);

    unmount();
  });
});
