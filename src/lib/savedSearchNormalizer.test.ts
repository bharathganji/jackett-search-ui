import { describe, expect, it } from "vitest";

import {
  MAX_LAST_CHECK_ERROR_LENGTH,
  MAX_LAST_SEEN_KEYS,
  normalizeCollection,
  normalizeLastCheckError,
  normalizeLastRunAt,
  normalizeLastSeenKeys,
  normalizeSavedSearchRecipe,
  normalizeTags,
  sanitizeFacets,
} from "./savedSearchNormalizer";

describe("savedSearchNormalizer", () => {
  it("normalizes collections, tags, lastRunAt, and caps lastSeenKeys at 200", () => {
    expect(normalizeCollection("  Movies  ")).toBe("Movies");
    expect(normalizeCollection("   ")).toBeUndefined();
    expect(normalizeCollection(123)).toBeUndefined();

    expect(normalizeTags(["4k", "4k", " hdr ", "", 99])).toEqual(["4k", "hdr"]);
    expect(normalizeTags([])).toBeUndefined();

    expect(normalizeLastRunAt(1700000000.9)).toBe(1700000000);
    expect(normalizeLastRunAt(-1)).toBeUndefined();
    expect(normalizeLastRunAt("bad")).toBeUndefined();

    const manyKeys = Array.from({ length: 250 }, (_, i) => `key-${i}`);
    const normalizedKeys = normalizeLastSeenKeys([...manyKeys, "key-0", "  "]);
    expect(normalizedKeys).toHaveLength(MAX_LAST_SEEN_KEYS);
    expect(normalizedKeys?.[0]).toBe("key-0");
    expect(normalizedKeys?.[199]).toBe("key-199");
  });

  it("sanitizes facets including invalid minGB/maxGB ranges and legacy fields", () => {
    const facets = sanitizeFacets({
      hideDead: true,
      minGB: 20,
      maxGB: 5,
      tvSeasons: [2, 1, 2, -1, 100],
      tvPackMode: "pack",
      releaseGroup: "FraMeSToR",
      year: 2024,
      publishAge: "7d",
      trackerType: "private",
    });

    expect(facets.hideDead).toBe(true);
    expect(facets.minGB).toBeNull();
    expect(facets.maxGB).toBeNull();
    expect(facets.seasons).toEqual([1, 2]);
    expect(facets.tvMode).toBe("pack");
    expect(facets.releaseGroups).toEqual(["FraMeSToR"]);
    expect(facets.year).toBe(2024);
    expect(facets.publishAge).toBe("7d");
    expect(facets.trackerType).toBe("private");
  });

  it("normalizes valid recipes including custom quality profile IDs and watchlist fields", () => {
    const recipe = normalizeSavedSearchRecipe({
      id: "recipe-1",
      name: "Dune 4K",
      createdAt: 1700000000000,
      collection: "Sci-Fi",
      tags: ["4k"],
      lastRunAt: 1700000100000,
      lastSeenKeys: ["hash-1", "hash-2"],
      state: {
        q: "dune",
        indexers: ["1337x"],
        categories: [2000],
        fi: [],
        f: "",
        sort: "BestMatch",
        dir: "desc",
        qualityPreset: "custom-abc-123",
        facets: { hideDead: true },
      },
    });

    expect(recipe).not.toBeNull();
    expect(recipe?.state.qualityPreset).toBe("custom-abc-123");
    expect(recipe?.lastRunAt).toBe(1700000100000);
    expect(recipe?.lastSeenKeys).toEqual(["hash-1", "hash-2"]);
  });

  it("rejects malformed recipes without query, structured ID, or browse mode", () => {
    expect(normalizeSavedSearchRecipe(null)).toBeNull();
    expect(
      normalizeSavedSearchRecipe({ id: "1", name: "Empty", state: { q: "" } })
    ).toBeNull();
  });

  it("normalizes lastCheckError by collapsing whitespace, capping length, and dropping empty/non-string values", () => {
    expect(normalizeLastCheckError("  Indexer\n  timeout\t504  ")).toBe(
      "Indexer timeout 504"
    );
    expect(normalizeLastCheckError("   \n\t  ")).toBeUndefined();
    expect(normalizeLastCheckError(42)).toBeUndefined();

    const longErr = "x".repeat(MAX_LAST_CHECK_ERROR_LENGTH + 50);
    expect(normalizeLastCheckError(longErr)).toHaveLength(
      MAX_LAST_CHECK_ERROR_LENGTH
    );

    const withError = normalizeSavedSearchRecipe({
      id: "recipe-err",
      name: "Broken",
      createdAt: 1700000000000,
      lastCheckStatus: "error",
      lastCheckError: "  Check failed for 2 indexers:\n yts, 1337x  ",
      state: { q: "dune" },
    });
    expect(withError?.lastCheckError).toBe(
      "Check failed for 2 indexers: yts, 1337x"
    );

    const legacy = normalizeSavedSearchRecipe({
      id: "recipe-legacy",
      name: "Legacy",
      createdAt: 1700000000000,
      lastCheckStatus: "error",
      state: { q: "dune" },
    });
    expect(legacy?.lastCheckStatus).toBe("error");
    expect(legacy?.lastCheckError).toBeUndefined();
  });
});
