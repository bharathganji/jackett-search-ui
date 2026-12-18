import { describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import {
  buildCachedIndexerStatuses,
  buildSearchCacheKey,
  buildSearchStreamRequest,
  extractFailedEntries,
  parseIndexerErrorPayload,
} from "./sseSearchHelpers";

describe("sseSearchHelpers", () => {
  describe("parseIndexerErrorPayload", () => {
    it("handles empty payloads", () => {
      expect(parseIndexerErrorPayload("   ")).toEqual({
        indexerId: null,
        errorMessage: "Indexer search failed",
      });
    });

    it("parses structured JSON payloads", () => {
      expect(
        parseIndexerErrorPayload(
          JSON.stringify({ indexer_id: "1337x", error: "Cloudflare 403" })
        )
      ).toEqual({
        indexerId: "1337x",
        errorMessage: "Cloudflare 403",
      });

      expect(
        parseIndexerErrorPayload(
          JSON.stringify({ indexer: "yts", message: "Timeout" })
        )
      ).toEqual({
        indexerId: "yts",
        errorMessage: "Timeout",
      });
    });

    it("parses plain-text backend formats", () => {
      expect(
        parseIndexerErrorPayload("Error searching rarbg: connection refused")
      ).toEqual({
        indexerId: "rarbg",
        errorMessage: "connection refused",
      });

      expect(parseIndexerErrorPayload("nyaasi: HTTP 502")).toEqual({
        indexerId: "nyaasi",
        errorMessage: "HTTP 502",
      });

      expect(parseIndexerErrorPayload("Unexpected network failure")).toEqual({
        indexerId: null,
        errorMessage: "Unexpected network failure",
      });
    });
  });

  describe("extractFailedEntries", () => {
    it("normalizes string and object failed entries", () => {
      expect(
        extractFailedEntries({
          failed: [
            "1337x",
            { indexer_id: "yts", error: "503" },
            { indexer: "nyaa" },
            { id: "   " },
          ],
        })
      ).toEqual([
        { indexerId: "1337x" },
        { indexerId: "yts", error: "503" },
        { indexerId: "nyaa" },
      ]);
    });

    it("returns empty array when failed is absent", () => {
      expect(extractFailedEntries({})).toEqual([]);
    });
  });

  describe("buildSearchCacheKey & buildSearchStreamRequest", () => {
    it("normalizes query, indexers, and categories into deterministic cache keys", () => {
      const a = buildSearchCacheKey(
        "Dune",
        { searchMode: "selected", selectedIndexers: ["yts", "1337x"] },
        [5000, 2000, 5000]
      );
      const b = buildSearchCacheKey(
        "dune",
        { searchMode: "selected", selectedIndexers: ["1337x", "yts"] },
        [2000, 5000]
      );
      expect(a.cacheKey).toBe(b.cacheKey);
      expect(a.useSelected).toBe(true);
      expect(a.sortedCategories).toEqual([2000, 5000]);
    });

    it("builds GET /search, GET /search/:id, and POST /search/multiple requests", () => {
      const allReq = buildSearchStreamRequest({
        baseUrl: "/api",
        query: "ubuntu",
        targetMode: "all",
        targetIndexers: [],
      });
      expect(allReq.method).toBe("GET");
      expect(allReq.url).toContain("/api/search?query=ubuntu");
      expect(allReq.url).toContain("include_mirrors=true");

      const singleReq = buildSearchStreamRequest({
        baseUrl: "/api",
        query: "ubuntu",
        targetMode: "selected",
        targetIndexers: ["1337x"],
        force: true,
      });
      expect(singleReq.method).toBe("GET");
      expect(singleReq.url).toContain("/api/search/1337x?");
      expect(singleReq.url).toContain("force=true");
      expect(singleReq.url).not.toContain("include_mirrors=true");

      const multiReq = buildSearchStreamRequest({
        baseUrl: "/api",
        query: "ubuntu",
        targetMode: "selected",
        targetIndexers: ["1337x", "yts"],
        categories: [2000],
      });
      expect(multiReq.method).toBe("POST");
      expect(multiReq.url).toContain("/api/search/multiple?");
      expect(multiReq.url).toContain("categories=2000");
      expect(multiReq.body).toEqual({ indexer_ids: ["1337x", "yts"] });

      const browseReq = buildSearchStreamRequest({
        baseUrl: "/api",
        query: "",
        targetMode: "all",
        targetIndexers: [],
        categories: [2000],
        mode: "browse",
      });
      expect(browseReq.url).toContain("mode=browse");
      expect(browseReq.url).toContain("categories=2000");

      const browseKey = buildSearchCacheKey(
        "",
        { searchMode: "all", selectedIndexers: [] },
        [2000],
        undefined,
        "browse"
      );
      const searchKey = buildSearchCacheKey(
        "",
        { searchMode: "all", selectedIndexers: [] },
        [2000],
        undefined,
        "search"
      );
      expect(browseKey.cacheKey).not.toBe(searchKey.cacheKey);
      expect(browseKey.cacheKey).toContain('"browse"');
    });
  });

  describe("buildCachedIndexerStatuses", () => {
    it("counts all mirrors across cached grouped results", () => {
      const results: JackettSearchResult[] = [
        {
          Title: "Movie",
          Link: "magnet:?xt=1",
          InfoHash: "h1",
          Seeders: 50,
          Leechers: 5,
          Size: 1000,
          IndexerId: "1337x",
          Year: 2024,
          Details: "",
          mirrors: [
            {
              Title: "Movie",
              Link: "magnet:?xt=1",
              InfoHash: "h1",
              Seeders: 50,
              Leechers: 5,
              Size: 1000,
              IndexerId: "1337x",
              Year: 2024,
              Details: "",
            },
            {
              Title: "Movie",
              Link: "magnet:?xt=2",
              InfoHash: "h1",
              Seeders: 20,
              Leechers: 2,
              Size: 1000,
              IndexerId: "yts",
              Year: 2024,
              Details: "",
            },
          ],
        },
      ];

      const { statuses, counts } = buildCachedIndexerStatuses(results);
      expect(statuses["1337x"]).toEqual({
        indexerId: "1337x",
        status: "complete",
        resultCount: 1,
      });
      expect(statuses["yts"]).toEqual({
        indexerId: "yts",
        status: "complete",
        resultCount: 1,
      });
      expect(counts.get("1337x")).toBe(1);
      expect(counts.get("yts")).toBe(1);
    });
  });
});
