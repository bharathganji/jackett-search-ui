import { describe, expect, it } from "vitest";

import { getApiBaseUrl } from "./apiClient";
import { buildProxiedTorrentUrl } from "./proxiedTorrentUrl";

describe("buildProxiedTorrentUrl", () => {
  it("encodes downloadUrl without filename when omitted or blank", () => {
    const base = getApiBaseUrl();
    expect(buildProxiedTorrentUrl("https://tracker.test/dl?id=42")).toBe(
      `${base}/downloads/torrent?url=https%3A%2F%2Ftracker.test%2Fdl%3Fid%3D42`
    );
    expect(buildProxiedTorrentUrl("https://tracker.test/dl?id=42", "   ")).toBe(
      `${base}/downloads/torrent?url=https%3A%2F%2Ftracker.test%2Fdl%3Fid%3D42`
    );
    expect(buildProxiedTorrentUrl("https://tracker.test/dl?id=42", null)).toBe(
      `${base}/downloads/torrent?url=https%3A%2F%2Ftracker.test%2Fdl%3Fid%3D42`
    );
  });

  it("trims and appends filename when provided", () => {
    const base = getApiBaseUrl();
    expect(
      buildProxiedTorrentUrl("https://tracker.test/dl/1", "  Ubuntu 24.04  ")
    ).toBe(
      `${base}/downloads/torrent?url=https%3A%2F%2Ftracker.test%2Fdl%2F1&filename=Ubuntu+24.04`
    );
  });
});
