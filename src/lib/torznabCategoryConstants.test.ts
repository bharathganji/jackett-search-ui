import { describe, expect, it } from "vitest";

import { MAX_TORZNAB_CATEGORIES } from "./torznabCategoryConstants";

describe("torznabCategoryConstants", () => {
  it("exports the Torznab category selection cap", () => {
    expect(MAX_TORZNAB_CATEGORIES).toBe(50);
  });
});
