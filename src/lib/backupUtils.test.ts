import { describe, expect, it } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";

import {
  BACKUP_SCHEMA_VERSION,
  buildBackupPayload,
  parseBackupJson,
  serializeBackupJson,
} from "./backupUtils";
import { BUILT_IN_QUALITY_PROFILES } from "./qualityProfiles";

describe("backupUtils", () => {
  it("serializes and round-trips a valid v1 backup payload", () => {
    const payload = buildBackupPayload({
      indexerProfiles: [
        {
          id: "prof-1",
          name: "Movies HD",
          indexerIds: ["1337x", "yts"],
          createdAt: 1700000000000,
          updatedAt: 1700000000000,
        },
      ],
      savedSearches: [
        {
          id: "ss-1",
          name: "4K Sci-Fi",
          createdAt: 1700000000000,
          state: {
            q: "dune",
            indexers: [],
            categories: [2000],
            fi: [],
            f: "",
            sort: "BestMatch",
            dir: "desc",
            qualityPreset: "4k_hdr",
            structured: DEFAULT_STRUCTURED_SEARCH_PARAMS,
            facets: DEFAULT_FACET_FILTERS,
          },
        },
      ],
      savedTorrents: [
        {
          Title: "Dune.2024.2160p.WEB-DL.HEVC-GRP",
          IndexerId: "1337x",
          Size: 15_000_000_000,
          Seeders: 80,
          Leechers: 5,
          Year: 2024,
          InfoHash: "abc123",
          Link: "",
          Details: "",
          savedKey: "hash:abc123",
          savedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      qualityPreset: "4k_hdr",
    });

    const json = serializeBackupJson(payload);
    const parsed = parseBackupJson(json);

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.payload.version).toBe(BACKUP_SCHEMA_VERSION);
    expect(parsed.payload.indexerProfiles).toHaveLength(1);
    expect(parsed.payload.savedSearches).toHaveLength(1);
    expect(parsed.payload.savedTorrents).toHaveLength(1);
    expect(parsed.payload.qualityPreset).toBe("4k_hdr");
    expect(parsed.warnings).toEqual([]);
  });

  it("rejects malformed JSON and unsupported schema versions", () => {
    expect(parseBackupJson("{not-json").ok).toBe(false);
    expect(parseBackupJson("[]").ok).toBe(false);
    expect(parseBackupJson(JSON.stringify({ version: 99 })).ok).toBe(false);
  });

  it("skips invalid entries with warnings instead of failing", () => {
    const raw = JSON.stringify({
      version: 1,
      indexerProfiles: [{ bad: true }],
      savedSearches: [{ bad: true }],
      savedTorrents: [{ bad: true }],
      qualityPreset: "nonexistent",
    });

    const parsed = parseBackupJson(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.payload.indexerProfiles).toEqual([]);
    expect(parsed.payload.savedSearches).toEqual([]);
    expect(parsed.payload.savedTorrents).toEqual([]);
    expect(parsed.payload.qualityPreset).toBe("balanced_1080p");
    expect(parsed.warnings.length).toBe(3);
  });

  it("round-trips customQualityProfiles and releaseRules while keeping v1 backward compatibility", () => {
    const payload = buildBackupPayload({
      indexerProfiles: [],
      savedSearches: [],
      savedTorrents: [],
      qualityPreset: "custom-anime",
      customQualityProfiles: [
        {
          id: "custom-anime",
          label: "Anime Compact",
          shortLabel: "Anime",
          description: "1080p HEVC",
          builtIn: false,
          weights: BUILT_IN_QUALITY_PROFILES[0]!.weights,
        },
      ],
      releaseRules: {
        blockedGroups: ["YTS"],
        blockedKeywords: ["CAM"],
      },
    });

    const parsed = parseBackupJson(serializeBackupJson(payload));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.payload.version).toBe(BACKUP_SCHEMA_VERSION);
    expect(parsed.payload.qualityPreset).toBe("custom-anime");
    expect(parsed.payload.customQualityProfiles).toHaveLength(1);
    expect(parsed.payload.customQualityProfiles?.[0]?.id).toBe("custom-anime");
    expect(parsed.payload.releaseRules).toEqual({
      blockedGroups: ["YTS"],
      blockedKeywords: ["CAM"],
    });
  });

  it("round-trips downloadClientPrefs with routingRules and omits empty credentials", () => {
    const payload = buildBackupPayload({
      indexerProfiles: [],
      savedSearches: [],
      savedTorrents: [],
      qualityPreset: "balanced_1080p",
      downloadClientPrefs: {
        clientId: "qbt-main",
        category: "downloads",
        tags: ["jackett"],
        paused: false,
        savePath: "/data/default",
        routingRules: {
          "qbt-main": {
            "2000": {
              category: "movies",
              tags: ["hd"],
              savePath: "/data/movies",
              paused: false,
            },
            "5000": {
              category: "tv",
              paused: true,
            },
          },
        },
      },
    });

    const parsed = parseBackupJson(serializeBackupJson(payload));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.payload.downloadClientPrefs).toEqual({
      clientId: "qbt-main",
      category: "downloads",
      tags: ["jackett"],
      paused: false,
      savePath: "/data/default",
      routingRules: {
        "qbt-main": {
          "2000": {
            category: "movies",
            tags: ["hd"],
            savePath: "/data/movies",
            paused: false,
          },
          "5000": {
            category: "tv",
            paused: true,
          },
        },
      },
    });
  });
});
