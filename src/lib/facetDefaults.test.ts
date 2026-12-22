import { describe, expect, it } from "vitest";

import { DEFAULT_FACET_FILTERS } from "./facetDefaults";

describe("facetDefaults", () => {
  it("provides clean default facet filter values", () => {
    expect(DEFAULT_FACET_FILTERS.hideDead).toBe(false);
    expect(DEFAULT_FACET_FILTERS.hideInClient).toBe(false);
    expect(DEFAULT_FACET_FILTERS.minSeeders).toBeNull();
    expect(DEFAULT_FACET_FILTERS.qualities).toEqual([]);
    expect(DEFAULT_FACET_FILTERS.episodes).toEqual([]);
    expect(DEFAULT_FACET_FILTERS.languages).toEqual([]);
    expect(DEFAULT_FACET_FILTERS.audioFlags).toEqual([]);
    expect(DEFAULT_FACET_FILTERS.editions).toEqual([]);
  });
});
