import { afterEach, describe, expect, it, vi } from "vitest";

import { FetchTimeoutError } from "@/lib/fetchWithTimeout";
import {
  INDEXER_TEST_TIMEOUT_MS,
  buildCategoryLabelMap,
  buildDynamicCategoryGroups,
  testIndexer,
} from "@/lib/indexerApi";
import type { Indexer } from "@/types/indexer";

describe("indexerApi", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("calls POST /api/indexers/{id}/test and returns parsed test response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          indexer_id: "1337x",
          status: "healthy",
          latency_ms: 142,
          error: null,
          tested_at: "2026-04-01T12:00:00Z",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await testIndexer("1337x");
    expect(res).toEqual({
      indexer_id: "1337x",
      status: "healthy",
      latency_ms: 142,
      error: null,
      tested_at: "2026-04-01T12:00:00Z",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/indexers/1337x/test"),
      expect.objectContaining({ method: "POST" })
    );
  });

  it("throws parsed API error when testIndexer fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: "Indexer unreachable" }), {
          status: 502,
          headers: { "Content-Type": "application/json" },
        })
      )
    );

    await expect(testIndexer("bad-idx")).rejects.toThrow("Indexer unreachable");
  });

  it("throws FetchTimeoutError when testIndexer hangs past timeout", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_input: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              const err = new Error("Aborted");
              err.name = "AbortError";
              reject(err);
            });
          })
      )
    );

    const pending = testIndexer("slow-idx");
    const assertion = expect(pending).rejects.toThrow(FetchTimeoutError);
    await vi.advanceTimersByTimeAsync(INDEXER_TEST_TIMEOUT_MS + 10);
    await assertion;
  });

  it("forwards caller AbortSignal and throws AbortError on manual abort", async () => {
    const controller = new AbortController();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_input: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              const err = new Error("The operation was aborted.");
              err.name = "AbortError";
              reject(err);
            });
          })
      )
    );

    const pending = testIndexer("1337x", controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });

  it("builds dynamic category groups with indexer support counts and custom 100000+ subcategories", () => {
    const indexers: Indexer[] = [
      {
        id: "idx-a",
        name: "Indexer A",
        type: "public",
        site_link: "https://idx-a.example",
        categories: ["Movies", "Other"],
        subcategories: [
          { id: 2000, name: "Movies", group: "Movies" },
          { id: 2045, name: "Movies/UHD", group: "Movies" },
          { id: 100001, name: "Custom Anime HD", group: "Other" },
        ],
      },
      {
        id: "idx-b",
        name: "Indexer B",
        type: "private",
        site_link: "https://idx-b.example",
        categories: ["Movies"],
        subcategories: [
          { id: 2000, name: "Movies", group: "Movies" },
          { id: 2045, name: "Movies/UHD", group: "Movies" },
        ],
      },
    ];

    const groups = buildDynamicCategoryGroups(indexers);
    const movies = groups.find((g) => g.id === 2000);
    expect(movies).toBeDefined();
    expect(movies?.indexerCount).toBe(2);
    expect(movies?.subcategories.find((s) => s.id === 2045)?.indexerCount).toBe(
      2
    );

    const other = groups.find((g) => g.id === 8000);
    expect(other).toBeDefined();
    expect(other?.label).toBe("Other");
    expect(other?.subcategories).toEqual([
      { id: 100001, label: "Custom Anime HD", indexerCount: 1 },
    ]);

    const labelMap = buildCategoryLabelMap(indexers);
    expect(labelMap.get(100001)).toBe("Custom Anime HD");
  });

  it("falls back to static Torznab groups when indexers have no subcategories", () => {
    const groups = buildDynamicCategoryGroups([]);
    expect(groups.length).toBeGreaterThanOrEqual(6);
    expect(groups[0]?.label).toBe("Movies");
  });
});
