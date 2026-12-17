import { describe, expect, it } from "vitest";

import type { Indexer } from "@/types/indexer";

import {
  getIndexerGroups,
  getIndexerHealthBadge,
  sortGroups,
} from "./indexerUtils";

describe("indexerUtils", () => {
  it("sorts category groups alphabetically with Other last", () => {
    expect(sortGroups(["TV", "Other", "Anime", "Movies"])).toEqual([
      "Anime",
      "Movies",
      "TV",
      "Other",
    ]);
  });

  it("deduplicates and sorts indexer categories", () => {
    const indexer: Indexer = {
      id: "test",
      name: "Test",
      site_link: "https://example.com",
      categories: ["TV", "Movies", "Other", "Movies"],
    };

    expect(getIndexerGroups(indexer)).toEqual(["Movies", "TV", "Other"]);
  });

  it("derives health badges for open, half_open, error, and closed circuit states", () => {
    expect(
      getIndexerHealthBadge({
        id: "a",
        name: "A",
        site_link: "",
        circuit_state: "open",
        cooldown_remaining_s: 12.2,
      })
    ).toEqual({
      label: "Cooldown 13s",
      variant: "warningSoft",
      title: "Circuit breaker open",
    });

    expect(
      getIndexerHealthBadge({
        id: "b",
        name: "B",
        site_link: "",
        circuit_state: "half_open",
      })
    ).toEqual({
      label: "Probing",
      variant: "warningSoft",
      title: "Circuit breaker half-open",
    });

    expect(
      getIndexerHealthBadge({
        id: "c",
        name: "C",
        site_link: "",
        last_error: "502 Bad Gateway",
      })
    ).toEqual({
      label: "Error",
      variant: "destructive",
      title: "502 Bad Gateway",
    });

    expect(
      getIndexerHealthBadge({
        id: "d",
        name: "D",
        site_link: "",
        circuit_state: "closed",
      })
    ).toEqual({
      label: "Healthy",
      variant: "successSoft",
    });

    expect(
      getIndexerHealthBadge({ id: "e", name: "E", site_link: "" })
    ).toBeNull();
  });
});
