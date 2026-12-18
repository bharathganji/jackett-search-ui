import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import {
  HIDDEN_RELEASES_STORAGE_KEY,
  normalizeHiddenRelease,
  useHiddenReleases,
} from "./useHiddenReleases";

const makeResult = (hash: string, title: string): JackettSearchResult => ({
  Title: title,
  Year: 2024,
  IndexerId: "1337x",
  Size: 4_000_000_000,
  Seeders: 25,
  Leechers: 2,
  InfoHash: hash,
  Link: `https://example.com/${hash}.torrent`,
  Details: `https://example.com/${hash}`,
});

describe("useHiddenReleases", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("hides single and multiple releases, supports undo via unhideKeys, and persists to localStorage", () => {
    const r1 = makeResult("aaaa1111", "Release.One.1080p");
    const r2 = makeResult("bbbb2222", "Release.Two.2160p");
    const r3 = makeResult("cccc3333", "Release.Three.720p");

    const { result } = renderHook(() => useHiddenReleases());
    expect(result.current.hiddenCount).toBe(0);

    let key1 = "";
    act(() => {
      key1 = result.current.hideRelease(r1);
    });
    expect(result.current.hiddenKeys.has(key1)).toBe(true);
    expect(result.current.hiddenCount).toBe(1);

    let bulkKeys: string[] = [];
    act(() => {
      bulkKeys = result.current.hideMany([r1, r2, r3]);
    });
    expect(bulkKeys).toHaveLength(2);
    expect(result.current.hiddenCount).toBe(3);

    const persisted = JSON.parse(
      localStorage.getItem(HIDDEN_RELEASES_STORAGE_KEY) || "[]"
    );
    expect(persisted).toHaveLength(3);

    act(() => {
      result.current.unhideKeys(bulkKeys);
    });
    expect(result.current.hiddenCount).toBe(1);
    expect(result.current.hiddenKeys.has(key1)).toBe(true);

    act(() => {
      result.current.clearHidden();
    });
    expect(result.current.hiddenCount).toBe(0);
  });

  it("normalizes and imports hidden releases in merge and replace modes", () => {
    expect(normalizeHiddenRelease(null)).toBeNull();
    expect(normalizeHiddenRelease({ key: "  " })).toBeNull();

    const { result } = renderHook(() => useHiddenReleases());
    act(() => {
      result.current.importHiddenReleases(
        [{ key: "k1", title: "One", hiddenAt: "2026-01-01T00:00:00.000Z" }],
        "merge"
      );
    });
    expect(result.current.hiddenCount).toBe(1);

    act(() => {
      result.current.importHiddenReleases(
        [{ key: "k2", title: "Two", hiddenAt: "2026-01-02T00:00:00.000Z" }],
        "replace"
      );
    });
    expect(result.current.hiddenReleases.map((e) => e.key)).toEqual(["k2"]);
  });
});
