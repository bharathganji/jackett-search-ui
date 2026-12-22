import { describe, expect, it } from "vitest";

import type { Indexer } from "@/types/indexer";

import {
  getIndexerGroups,
  getIndexerHealthBadge,
  getIndexerHealthBucket,
  sortGroups,
} from "./indexerUtils";

describe("indexerUtils", () => {
  it("sorts groups alphabetically with Other last", () => {
    expect(sortGroups(["Other", "TV", "Audio", "Movies"])).toEqual([
      "Audio",
      "Movies",
      "TV",
      "Other",
    ]);
  });

  it("extracts and caches indexer category groups", () => {
    const idx: Indexer = {
      id: "test",
      site_link: "https://example.com",
      categories: ["TV", "Other", "Movies", "TV"],
    };
    const groups = getIndexerGroups(idx);
    expect(groups).toEqual(["Movies", "TV", "Other"]);
    expect(getIndexerGroups(idx)).toBe(groups);
  });

  it("resolves health badge and bucket with healthOverride precedence", () => {
    const base: Indexer = {
      id: "idx",
      site_link: "https://example.com",
      circuit_state: "closed",
      consecutive_failures: 0,
      last_error: null,
    };

    expect(getIndexerHealthBadge(base)?.label).toBe("Healthy");
    expect(getIndexerHealthBucket(base)).toBe("healthy");

    expect(
      getIndexerHealthBucket(base, {
        circuit_state: "open",
        cooldown_remaining_s: 30,
        consecutive_failures: 3,
        last_error: "503",
      })
    ).toBe("cooldown");

    expect(
      getIndexerHealthBucket(base, {
        circuit_state: "half_open",
        cooldown_remaining_s: 0,
        consecutive_failures: 1,
        last_error: null,
      })
    ).toBe("probing");

    expect(
      getIndexerHealthBucket(base, {
        circuit_state: "closed",
        cooldown_remaining_s: 0,
        consecutive_failures: 2,
        last_error: "Timeout",
      })
    ).toBe("error");

    expect(
      getIndexerHealthBucket({ id: "minimal", site_link: "https://a.test" })
    ).toBeNull();
  });
});
