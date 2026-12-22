import { describe, expect, it } from "vitest";

import {
  ALL_TORZNAB_CATEGORY_LABELS,
  BROWSE_CATEGORY_SHELF,
  MAX_TORZNAB_CATEGORIES,
  TORZNAB_CATEGORY_GROUPS,
  formatBrowseLabel,
  getTorznabCategoryLabel,
} from "./torznabCategories";

describe("torznabCategories", () => {
  it("exposes category groups, shelf items, and lookup table", () => {
    expect(MAX_TORZNAB_CATEGORIES).toBe(50);
    expect(BROWSE_CATEGORY_SHELF.length).toBeGreaterThanOrEqual(7);
    expect(TORZNAB_CATEGORY_GROUPS.length).toBe(7);
    expect(ALL_TORZNAB_CATEGORY_LABELS.get(2000)).toBe("Movies");
    expect(ALL_TORZNAB_CATEGORY_LABELS.get(5040)).toBe("TV HD");
  });

  it("resolves static, dynamic, and fallback category labels", () => {
    const dynamic = new Map([[9999, "Custom Cat"]]);
    expect(getTorznabCategoryLabel(2000)).toBe("Movies");
    expect(getTorznabCategoryLabel(9999, dynamic)).toBe("Custom Cat");
    expect(getTorznabCategoryLabel(9999)).toBe("Category 9999");
  });

  it("formats browse labels for empty, single, pair, and overflow lists", () => {
    expect(formatBrowseLabel([])).toBe("Latest releases");
    expect(formatBrowseLabel([2000])).toBe("Latest releases in Movies");
    expect(formatBrowseLabel([2000, 5000])).toBe(
      "Latest releases in Movies, TV"
    );
    expect(formatBrowseLabel([2000, 5000, 3000, 4000])).toBe(
      "Latest releases in Movies, TV +2"
    );
  });
});
