import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { DownloadClientInfo } from "@/lib/api";

import { useDownloadClientPrefs } from "./useDownloadClientPrefs";

const clients: DownloadClientInfo[] = [
  {
    id: "qbit",
    name: "qBittorrent",
    type: "qbittorrent",
    configured: true,
    reachable: true,
    category_save_paths: {},
    available_tags: [],
    default_save_path: null,
    default_category: null,
    supports_categories: true,
    supports_tags: true,
    supports_paused: true,
    supports_save_path: true,
    default_paused: true,
    default_tags: ["jackett"],
    categories: ["movies"],
  },
  {
    id: "tr",
    name: "Transmission",
    type: "transmission",
    configured: true,
    reachable: true,
    category_save_paths: {},
    available_tags: [],
    default_save_path: null,
    default_category: null,
    supports_categories: false,
    supports_tags: false,
    supports_paused: true,
    supports_save_path: true,
    default_paused: false,
    default_tags: [],
    categories: [],
  },
];

describe("useDownloadClientPrefs", () => {
  it("resolves activeClient, updates prefs and routing rules, and deduplicates tags", () => {
    const { result } = renderHook(() =>
      useDownloadClientPrefs(clients, "qbit")
    );

    expect(result.current.activeClient?.id).toBe("qbit");
    expect(result.current.effectivePaused).toBe(true);
    expect(result.current.effectiveTags).toEqual(["jackett"]);

    act(() => {
      result.current.setTags([" movies ", "movies", "", "4k"]);
      result.current.setCategory("movies");
      result.current.setSavePath("/downloads/movies");
      result.current.setPaused(false);
      result.current.setRoutingRule(2000, { category: "movies" });
    });

    expect(result.current.effectiveTags).toEqual(["movies", "4k"]);
    expect(result.current.prefs.category).toBe("movies");
    expect(result.current.savePath).toBe("/downloads/movies");
    expect(result.current.effectivePaused).toBe(false);
    expect(result.current.activeRoutingRules["2000"]).toEqual({
      category: "movies",
    });

    act(() => {
      result.current.clearAllRoutingRules();
      result.current.setSelectedClientId("tr");
    });

    expect(result.current.activeClient?.id).toBe("tr");
    expect(result.current.activeRoutingRules).toEqual({});
  });
});
