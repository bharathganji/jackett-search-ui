import { describe, expect, it } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { createDefaultUrlSearchState } from "@/lib/urlSearchStateDefaults";

import {
  cloneUrlSearchState,
  normalizeCollection,
  normalizeLastCheckError,
  normalizeLastSeenKeys,
  normalizeTags,
  sanitizeSavedSearchesLight,
} from "./savedSearchCore";

describe("savedSearchCore", () => {
  it("normalizes collection, tags, lastSeenKeys, and lastCheckError", () => {
    expect(normalizeCollection("  Movies  ")).toBe("Movies");
    expect(normalizeCollection("   ")).toBeUndefined();
    expect(normalizeTags([" 4k ", "4k", "", 123])).toEqual(["4k"]);
    expect(normalizeLastSeenKeys([" a ", "a", ""])).toEqual(["a"]);
    expect(normalizeLastCheckError("  line1\n  line2  ")).toBe("line1 line2");
  });

  it("clones UrlSearchState arrays and facets deeply", () => {
    const base = createDefaultUrlSearchState();
    base.q = "  dune  ";
    base.facets = { ...DEFAULT_FACET_FILTERS, qualities: ["2160p"] };
    const cloned = cloneUrlSearchState(base);
    expect(cloned.q).toBe("dune");
    expect(cloned.facets.qualities).toEqual(["2160p"]);
    expect(cloned.facets.qualities).not.toBe(base.facets.qualities);
  });

  it("filters malformed entries and deduplicates IDs in sanitizeSavedSearchesLight", () => {
    const state = createDefaultUrlSearchState();
    const res = sanitizeSavedSearchesLight([
      null,
      { id: "", name: "Bad", state },
      { id: "1", name: "Valid", createdAt: 1, state },
      { id: "1", name: "Dup", createdAt: 2, state },
    ]);
    expect(res).toHaveLength(1);
    expect(res[0]?.name).toBe("Valid");
  });
});
