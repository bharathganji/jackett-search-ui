import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  INDEXER_PROFILES_STORAGE_KEY,
  MAX_INDEXER_PROFILES,
  useIndexerProfiles,
} from "./useIndexerProfiles";

describe("useIndexerProfiles", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it("creates, renames, updates, and deletes indexer profiles", () => {
    const { result } = renderHook(() => useIndexerProfiles());

    let createdId = "";
    act(() => {
      const created = result.current.createProfile("4K Movies", [
        "yts",
        "1337x",
        "yts",
      ]);
      expect(created).not.toBeNull();
      createdId = created!.id;
    });

    expect(result.current.profiles).toHaveLength(1);
    expect(result.current.profiles[0]!.name).toBe("4K Movies");
    expect(result.current.profiles[0]!.indexerIds).toEqual(["yts", "1337x"]);

    act(() => {
      result.current.renameProfile(createdId, "UHD Cinema");
    });
    expect(result.current.profiles[0]!.name).toBe("UHD Cinema");

    act(() => {
      result.current.updateProfile(createdId, ["torrentgalaxy"]);
    });
    expect(result.current.profiles[0]!.indexerIds).toEqual(["torrentgalaxy"]);

    act(() => {
      result.current.deleteProfile(createdId);
    });
    expect(result.current.profiles).toHaveLength(0);
  });

  it("rejects empty names or empty indexer lists", () => {
    const { result } = renderHook(() => useIndexerProfiles());
    act(() => {
      expect(result.current.createProfile("   ", ["yts"])).toBeNull();
      expect(result.current.createProfile("Empty", [])).toBeNull();
    });
    expect(result.current.profiles).toHaveLength(0);
  });

  it("enforces MAX_INDEXER_PROFILES cap and survives corrupted storage", () => {
    window.localStorage.setItem(
      INDEXER_PROFILES_STORAGE_KEY,
      "{not valid json"
    );
    const { result } = renderHook(() => useIndexerProfiles());
    expect(result.current.profiles).toEqual([]);

    for (let i = 0; i < MAX_INDEXER_PROFILES + 5; i++) {
      act(() => {
        result.current.createProfile(`Profile ${i}`, [`idx-${i}`]);
      });
    }
    expect(result.current.profiles).toHaveLength(MAX_INDEXER_PROFILES);
  });

  it("returns exact numeric import counts in merge and replace modes", () => {
    const { result } = renderHook(() => useIndexerProfiles());

    act(() => {
      result.current.createProfile("Existing", ["yts"]);
    });

    const existingId = result.current.profiles[0]!.id;
    let mergeCount = -1;
    act(() => {
      mergeCount = result.current.importProfiles(
        [
          {
            id: existingId,
            name: "Duplicate",
            indexerIds: ["yts"],
            createdAt: 1,
            updatedAt: 1,
          },
          {
            id: "p-2",
            name: "Movies",
            indexerIds: ["1337x"],
            createdAt: 1,
            updatedAt: 1,
          },
          {
            id: "p-3",
            name: "TV",
            indexerIds: ["eztv"],
            createdAt: 1,
            updatedAt: 1,
          },
        ],
        "merge"
      );
    });
    expect(mergeCount).toBe(2);
    expect(result.current.profiles).toHaveLength(3);

    let replaceCount = -1;
    act(() => {
      replaceCount = result.current.importProfiles(
        [
          {
            id: "p-99",
            name: "Fresh",
            indexerIds: ["nyaa"],
            createdAt: 1,
            updatedAt: 1,
          },
        ],
        "replace"
      );
    });
    expect(replaceCount).toBe(1);
    expect(result.current.profiles).toHaveLength(1);
    expect(result.current.profiles[0]!.name).toBe("Fresh");
  });
});
