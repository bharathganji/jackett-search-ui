import { beforeEach, describe, expect, it } from "vitest";

import { readInitialSavedTorrentsCount } from "./savedTorrentsCount";

describe("readInitialSavedTorrentsCount", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns 0 when localStorage is empty or malformed", () => {
    expect(readInitialSavedTorrentsCount()).toBe(0);
    window.localStorage.setItem("jackett-saved-torrents", "{not-json");
    expect(readInitialSavedTorrentsCount()).toBe(0);
    window.localStorage.setItem("jackett-saved-torrents", JSON.stringify({}));
    expect(readInitialSavedTorrentsCount()).toBe(0);
  });

  it("counts valid saved torrent entries with non-empty Title", () => {
    window.localStorage.setItem(
      "jackett-saved-torrents",
      JSON.stringify([
        { Title: "Ubuntu 24.04", savedKey: "k1" },
        { Title: "   " },
        null,
        { Title: "Fedora 41", savedKey: "k2" },
      ])
    );
    expect(readInitialSavedTorrentsCount()).toBe(2);
  });
});
