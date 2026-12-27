import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { IndexerHealthOverride } from "@/hooks/useIndexers";
import type { Indexer } from "@/types/indexer";

import { useIndexerSelectorFilters } from "./useIndexerSelectorFilters";

const indexers: Indexer[] = [
  {
    id: "1337x",
    name: "1337x",
    description: "General",
    type: "public",
    site_link: "https://1337x.to",
    categories: [{ id: 2000, name: "Movies", group: "Movies" }],
    tags: ["fast"],
    circuit_state: "closed",
  },
  {
    id: "nyaa",
    name: "Nyaa",
    description: "Anime",
    type: "public",
    site_link: "https://nyaa.si",
    categories: [{ id: 5070, name: "TV/Anime", group: "TV" }],
    tags: ["anime"],
    circuit_state: "closed",
    last_error: "timeout",
  },
];

describe("useIndexerSelectorFilters", () => {
  it("computes health counts with overrides, filters indexers, and clears filters", () => {
    const { result, rerender } = renderHook(
      ({ overrides }) => useIndexerSelectorFilters(indexers, overrides),
      {
        initialProps: {
          overrides: undefined as
            Record<string, IndexerHealthOverride> | undefined,
        },
      }
    );

    expect(result.current.healthCounts.counts.healthy).toBe(1);
    expect(result.current.healthCounts.counts.error).toBe(1);
    expect(result.current.isFiltered).toBe(false);

    rerender({
      overrides: { nyaa: { circuit_state: "closed", last_error: null } },
    });
    expect(result.current.healthCounts.counts.healthy).toBe(2);
    expect(result.current.healthCounts.counts.error).toBe(0);

    act(() => {
      result.current.setSelectedHealth("healthy");
      result.current.setSelectedTag("anime");
    });
    expect(result.current.isFiltered).toBe(true);
    expect(result.current.filteredIndexers.map((i) => i.id)).toEqual(["nyaa"]);

    act(() => {
      result.current.clearFilters();
    });
    expect(result.current.isFiltered).toBe(false);
    expect(result.current.filteredIndexers).toHaveLength(2);
  });
});
