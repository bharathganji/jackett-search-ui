import { describe, expect, it, vi } from "vitest";

import * as api from "@/lib/api";

import {
  parseRawDownloadLinks,
  sendRawLinksToClient,
} from "./rawDownloadLinks";

describe("rawDownloadLinks", () => {
  it("parses magnet URIs and Jackett /dl/ URLs, deduplicating entries", () => {
    const magnet =
      "magnet:?xt=urn:btih:1234567890abcdef1234567890abcdef12345678&dn=Dune+2021";
    const jackettUrl =
      "https://jackett.local/dl/1337x/?jackett_apikey=abc&file=dune";

    const result = parseRawDownloadLinks(`${magnet}\n${magnet}\n${jackettUrl}`);
    expect(result.rejected).toHaveLength(0);
    expect(result.truncatedCount).toBe(0);
    expect(result.items).toEqual([
      { title: "Dune 2021", magnet_uri: magnet },
      { title: "Jackett torrent link", download_url: jackettUrl },
    ]);
  });

  it("rejects arbitrary non-Jackett URLs and malformed links", () => {
    const result = parseRawDownloadLinks(
      "https://evil.example/file.torrent\nmagnet:?dn=NoHash\nnot-a-link"
    );
    expect(result.items).toHaveLength(0);
    expect(result.rejected).toHaveLength(3);
    expect(result.rejected[0]?.reason).toContain("Jackett /dl/");
    expect(result.rejected[1]?.reason).toContain("btih/btmh");
  });

  it("enforces maxItems cap and counts truncated links", () => {
    const lines = Array.from(
      { length: 4 },
      (_, i) =>
        `magnet:?xt=urn:btih:1234567890abcdef1234567890abcdef1234567${i}&dn=Item+${i}`
    ).join("\n");
    const result = parseRawDownloadLinks(lines, 2);
    expect(result.items).toHaveLength(2);
    expect(result.truncatedCount).toBe(2);
  });

  it("sends parsed links via sendToDownloadClient (POST /downloads/send)", async () => {
    const spy = vi.spyOn(api, "sendToDownloadClient").mockResolvedValue({
      client_id: "qbit",
      queued: 1,
      duplicates: 0,
      failed: 0,
      results: [
        { index: 0, id: "1", title: "Dune", status: "queued", error: null },
      ],
    });

    await sendRawLinksToClient(
      "qbit",
      [{ title: "Dune", magnet_uri: "magnet:?xt=urn:btih:abc" }],
      { category: "movies", tags: ["4k"], paused: true }
    );

    expect(spy).toHaveBeenCalledWith({
      client_id: "qbit",
      items: [{ title: "Dune", magnet_uri: "magnet:?xt=urn:btih:abc" }],
      category: "movies",
      tags: ["4k"],
      paused: true,
    });
    spy.mockRestore();
  });
});
