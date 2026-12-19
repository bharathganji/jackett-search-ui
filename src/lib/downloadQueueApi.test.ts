import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fetchDownloadTorrentFiles,
  updateDownloadTorrentFilesPriority,
  updateDownloadTorrentMetadata,
} from "./downloadQueueApi";

describe("downloadQueueApi", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fetches and normalizes torrent files with client_id", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          client_id: "qbit",
          info_hash: "abc123",
          files: [
            {
              index: 0,
              path: "Movie/video.mkv",
              size: 1024,
              progress: 1.5,
              priority: 7,
            },
            {
              path: "Movie/readme.txt",
              size: 10,
              progress: -0.2,
              priority: 99,
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res = await fetchDownloadTorrentFiles("abc123", "qbit");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/downloads/torrents/files?hash=abc123&client_id=qbit",
      expect.objectContaining({ method: "GET" })
    );
    expect(res.files).toEqual([
      {
        index: 0,
        path: "Movie/video.mkv",
        size: 1024,
        progress: 1,
        priority: 7,
      },
      {
        index: 1,
        path: "Movie/readme.txt",
        size: 10,
        progress: 0,
        priority: 1,
      },
    ]);
  });

  it("throws ApiHttpError when fetching files fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: "Not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      })
    );

    await expect(fetchDownloadTorrentFiles("badhash")).rejects.toThrow(
      "Not found"
    );
  });

  it("posts file priority updates", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          client_id: "qbit",
          info_hash: "abc123",
          file_indices: [0, 2],
          priority: 0,
          success: true,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res = await updateDownloadTorrentFilesPriority({
      client_id: "qbit",
      hash: "abc123",
      file_indices: [0, 2],
      priority: 0,
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/downloads/torrents/files",
      expect.objectContaining({ method: "POST" })
    );
    expect(res.success).toBe(true);
    expect(res.priority).toBe(0);
  });

  it("posts torrent metadata updates", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          client_id: "qbit",
          hashes: ["abc123"],
          success: true,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const res = await updateDownloadTorrentMetadata({
      client_id: "qbit",
      hashes: ["abc123"],
      category: "movies",
      add_tags: ["4k"],
      remove_tags: ["old"],
      save_path: "/data/movies",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/downloads/torrents/metadata",
      expect.objectContaining({ method: "POST" })
    );
    expect(res.success).toBe(true);
  });

  it("throws ApiHttpError when metadata update fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ detail: "Unsupported" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      })
    );

    await expect(
      updateDownloadTorrentMetadata({
        hashes: ["abc123"],
        category: "movies",
      })
    ).rejects.toThrow("Unsupported");
  });
});
