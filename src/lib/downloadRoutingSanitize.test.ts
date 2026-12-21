import { describe, expect, it } from "vitest";

import {
  countRoutingRules,
  hasAnyRoutingRules,
  sanitizeClientRoutingRules,
  sanitizeRoutingRule,
  sanitizeRoutingRulesByClient,
} from "./downloadRoutingSanitize";

describe("downloadRoutingSanitize", () => {
  it("sanitizes individual routing rules", () => {
    expect(sanitizeRoutingRule(null)).toBeNull();
    expect(sanitizeRoutingRule({})).toBeNull();
    expect(
      sanitizeRoutingRule({
        category: "  movies ",
        tags: ["uhd", "uhd", " ", 123],
        paused: true,
        savePath: " /data/movies ",
      })
    ).toEqual({
      category: "movies",
      tags: ["uhd"],
      paused: true,
      savePath: "/data/movies",
    });
  });

  it("sanitizes client and multi-client routing maps", () => {
    const byClient = sanitizeRoutingRulesByClient({
      " qb ": {
        "2000": { category: "movies" },
        "9999": { category: "invalid" },
      },
      empty: {},
    });
    expect(byClient).toEqual({
      qb: { "2000": { category: "movies" } },
    });
    expect(countRoutingRules(byClient.qb)).toBe(1);
    expect(hasAnyRoutingRules(byClient)).toBe(true);
    expect(hasAnyRoutingRules({})).toBe(false);
    expect(sanitizeClientRoutingRules(null)).toEqual({});
  });
});
