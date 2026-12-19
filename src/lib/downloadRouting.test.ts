import { describe, expect, it } from "vitest";

import type { DownloadClientInfo, DownloadSendItem } from "@/lib/api";

import {
  applyItemDestinationOverrides,
  countRoutingRules,
  hasAnyRoutingRules,
  resolveItemDestination,
  resolveTorznabParentGroupId,
  sanitizeRoutingRulesByClient,
  summarizeBatchRoutes,
} from "./downloadRouting";

const qbClient: DownloadClientInfo = {
  id: "qb-main",
  type: "qbittorrent",
  name: "qBittorrent",
  configured: true,
  reachable: true,
  categories: ["movies", "tv", "music"],
  category_save_paths: {
    movies: "/data/movies",
    tv: "/data/tv",
    music: "/data/music",
  },
  available_tags: ["jackett", "4k", "anime"],
  default_save_path: "/data/downloads",
  default_category: "default-cat",
  default_tags: ["jackett"],
  default_paused: false,
  supports_categories: true,
  supports_tags: true,
  supports_paused: true,
  supports_save_path: true,
};

const transmissionClient: DownloadClientInfo = {
  ...qbClient,
  id: "tr-main",
  type: "transmission",
  name: "Transmission",
  supports_categories: false,
  categories: [],
  category_save_paths: {},
};

const basePrefs = {
  category: "",
  tags: null,
  paused: null,
  savePath: "",
};

describe("downloadRouting", () => {
  it("maps child Torznab categories to parent group IDs", () => {
    expect(resolveTorznabParentGroupId([2045])).toBe(2000);
    expect(resolveTorznabParentGroupId([5070])).toBe(5000);
    expect(resolveTorznabParentGroupId([3040])).toBe(3000);
    expect(resolveTorznabParentGroupId([7020])).toBe(7000);
    expect(resolveTorznabParentGroupId([9999])).toBeNull();
    expect(resolveTorznabParentGroupId([])).toBeNull();
    expect(resolveTorznabParentGroupId(undefined)).toBeNull();
  });

  it("sanitizes routing rules by client and drops invalid parent keys", () => {
    const sanitized = sanitizeRoutingRulesByClient({
      "qb-main": {
        "2000": {
          category: " movies ",
          tags: [" 4k ", "4k", ""],
          paused: true,
          savePath: " /data/movies ",
        },
        "9999": { category: "invalid" },
        "5000": { category: "   " },
      },
      "": { "2000": { category: "ignored" } },
    });

    expect(sanitized).toEqual({
      "qb-main": {
        "2000": {
          category: "movies",
          tags: ["4k"],
          paused: true,
          savePath: "/data/movies",
        },
      },
    });
    expect(countRoutingRules(sanitized["qb-main"])).toBe(1);
    expect(hasAnyRoutingRules(sanitized)).toBe(true);
    expect(hasAnyRoutingRules({})).toBe(false);
  });

  it("resolves destination with precedence override > rule > global prefs > client default", () => {
    const rules = {
      "2000": { category: "movies", savePath: "/data/movies-4k", paused: true },
    };

    const fromRule = resolveItemDestination({
      result: { Category: [2045] },
      client: qbClient,
      prefs: basePrefs,
      routingRules: rules,
    });
    expect(fromRule.source).toBe("rule");
    expect(fromRule.category).toBe("movies");
    expect(fromRule.savePath).toBe("/data/movies-4k");
    expect(fromRule.paused).toBe(true);

    const fromOverride = resolveItemDestination({
      result: { Category: [2045] },
      client: qbClient,
      prefs: basePrefs,
      routingRules: rules,
      override: { category: "tv", paused: false, tags: [] },
    });
    expect(fromOverride.source).toBe("override");
    expect(fromOverride.category).toBe("tv");
    expect(fromOverride.paused).toBe(false);
    expect(fromOverride.tags).toEqual([]);
  });

  it("attaches per-item overrides only when rules/overrides exist and respects client capabilities", () => {
    const baseItem: DownloadSendItem = {
      id: "1",
      title: "Movie",
      magnet_uri: "magnet:?xt=urn:btih:1234",
    };

    const untouched = applyItemDestinationOverrides({
      item: baseItem,
      result: { Category: [2045] },
      client: qbClient,
    });
    expect(untouched).toEqual(baseItem);

    const qbOverridden = applyItemDestinationOverrides({
      item: baseItem,
      result: { Category: [2045] },
      client: qbClient,
      routingRules: { "2000": { category: "movies", tags: [], paused: false } },
    });
    expect(qbOverridden).toEqual({
      ...baseItem,
      category: "movies",
      tags: [],
      paused: false,
    });

    const trOverridden = applyItemDestinationOverrides({
      item: baseItem,
      result: { Category: [2045] },
      client: transmissionClient,
      routingRules: {
        "2000": { category: "movies", savePath: "/data/movies" },
      },
    });
    expect(trOverridden.category).toBeUndefined();
    expect(trOverridden.save_path).toBe("/data/movies");
  });

  it("summarizes mixed-media batch routes in Torznab group order", () => {
    const summary = summarizeBatchRoutes({
      results: [
        { Category: [3040] },
        { Category: [2045] },
        { Category: [2040] },
        { Category: [5070] },
        { Category: [] },
      ],
      client: qbClient,
      prefs: basePrefs,
      routingRules: {
        "2000": { category: "movies" },
        "5000": { category: "tv" },
        "3000": { category: "music" },
      },
      batchOverride: { paused: true },
    });

    expect(summary.map((s) => `${s.label}:${s.count}`)).toEqual([
      "Movies:2",
      "TV:1",
      "Audio:1",
      "Default:1",
    ]);
    expect(summary.every((s) => s.destination.paused === true)).toBe(true);
  });

  it("omits wire fields on explicit empty overrides so backend uses client defaults instead of global prefs", () => {
    const globalPrefs = {
      category: "global-movies",
      tags: ["global-tag"],
      paused: true,
      savePath: "/global/path",
    };

    const cleared = resolveItemDestination({
      result: { Category: [2045] },
      client: qbClient,
      prefs: globalPrefs,
      routingRules: {
        "2000": { category: "movies", savePath: "/data/movies-rule" },
      },
      override: { category: "", savePath: "", tags: [], paused: false },
    });

    expect(cleared.source).toBe("override");
    // Preview displays client defaults
    expect(cleared.category).toBe("default-cat");
    expect(cleared.savePath).toBe("/data/downloads");
    expect(cleared.tags).toEqual([]);
    expect(cleared.paused).toBe(false);
    // Wire payload omits category & save_path (never sends client default_save_path)
    expect(cleared.wire).toEqual({
      tags: [],
      paused: false,
    });
    expect("category" in cleared.wire).toBe(false);
    expect("save_path" in cleared.wire).toBe(false);
  });

  it("emits global preferences on wire payload when no override or rule matches", () => {
    const baseItem: DownloadSendItem = {
      id: "1",
      title: "Movie",
      magnet_uri: "magnet:?xt=urn:btih:1234",
    };
    const globalPrefs = {
      category: "movies",
      tags: ["global-tag"],
      paused: false,
      savePath: "/custom/movies",
    };

    const resolvedItem = applyItemDestinationOverrides({
      item: baseItem,
      result: { Category: [2045] },
      client: qbClient,
      prefs: globalPrefs,
    });

    expect(resolvedItem).toEqual({
      ...baseItem,
      category: "movies",
      tags: ["global-tag"],
      paused: false,
      save_path: "/custom/movies",
    });

    // Respects capability flags when global prefs are present
    const trResolved = applyItemDestinationOverrides({
      item: baseItem,
      result: { Category: [2045] },
      client: transmissionClient,
      prefs: globalPrefs,
    });
    expect(trResolved.category).toBeUndefined();
    expect(trResolved.save_path).toBe("/custom/movies");
  });
});
