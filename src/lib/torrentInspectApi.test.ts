import { afterEach, describe, expect, it, vi } from "vitest";

import { FetchTimeoutError } from "@/lib/fetchWithTimeout";
import {
  EXTENSIONLESS_SENTINEL,
  TORRENT_INSPECT_TIMEOUT_MS,
  buildFileTree,
  collectDescendantFileIndices,
  computeUnwantedCountByFolderPath,
  flattenVisibleFileTree,
  getFileExtension,
  inspectTorrent,
  isSuspiciousFilePath,
  normalizeExtensionKey,
} from "@/lib/torrentInspectApi";

describe("torrentInspectApi", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("fetches and returns torrent inspect payload", async () => {
    const payload = {
      source: "torrent" as const,
      name: "Dune.Part.Two.2024.2160p",
      info_hash: "abc123",
      total_size: 4000,
      file_count: 2,
      files: [
        { path: "Dune/movie.mkv", size: 3500 },
        { path: "Dune/subs/en.srt", size: 500 },
      ],
      truncated: false,
      piece_length: 4194304,
      piece_count: 100,
      private: false,
      comment: "Encoded by group",
      created_by: "mktorrent",
      creation_date: 1700000000,
      trackers: ["udp://tracker.example:6969"],
    };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await inspectTorrent("https://jackett.local/dl/1");
    expect(res).toEqual(payload);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/downloads/torrent/inspect?url="),
      expect.objectContaining({ method: "GET" })
    );
  });

  it("throws parsed error on non-OK inspectTorrent response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ detail: "Failed to parse torrent" }), {
          status: 422,
          headers: { "Content-Type": "application/json" },
        })
      )
    );

    await expect(inspectTorrent("https://jackett.local/bad")).rejects.toThrow(
      "Failed to parse torrent"
    );
  });

  it("throws FetchTimeoutError when inspectTorrent stalls past timeout", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_input: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              const err = new Error("Aborted");
              err.name = "AbortError";
              reject(err);
            });
          })
      )
    );

    const pending = inspectTorrent("https://jackett.local/slow.torrent");
    const assertion = expect(pending).rejects.toThrow(FetchTimeoutError);
    await vi.advanceTimersByTimeAsync(TORRENT_INSPECT_TIMEOUT_MS + 10);
    await assertion;
  });

  it("aborts inspectTorrent with AbortError when caller signal aborts", async () => {
    const controller = new AbortController();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_input: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              const err = new Error("The operation was aborted.");
              err.name = "AbortError";
              reject(err);
            });
          })
      )
    );

    const pending = inspectTorrent(
      "https://jackett.local/cancel.torrent",
      controller.signal
    );
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });

  it("detects suspicious executable extensions and extracts normal extensions", () => {
    expect(isSuspiciousFilePath("Release/Codec_Install.exe")).toBe(true);
    expect(isSuspiciousFilePath("Release/run.BAT")).toBe(true);
    expect(isSuspiciousFilePath("Release/movie.mkv.lnk")).toBe(true);
    expect(isSuspiciousFilePath("Release/payload.jar")).toBe(true);
    expect(isSuspiciousFilePath("Release/install.SH")).toBe(true);
    expect(isSuspiciousFilePath("Release/movie.mkv")).toBe(false);
    expect(isSuspiciousFilePath("README")).toBe(false);

    expect(getFileExtension("Dune/movie.MKV")).toBe(".mkv");
    expect(getFileExtension("Dune/README")).toBe("");
    expect(normalizeExtensionKey(EXTENSIONLESS_SENTINEL)).toBe("");
    expect(normalizeExtensionKey(".MKV")).toBe(".mkv");
  });

  it("builds a hierarchical folder tree sorted by folders first then name asc", () => {
    const tree = buildFileTree([
      { path: "Root/small.nfo", size: 100 },
      { path: "Root/Subs/en.srt", size: 500 },
      { path: "Root/Subs/fr.srt", size: 700 },
      { path: "Root/movie.mkv", size: 5000 },
    ]);

    expect(tree).toHaveLength(1);
    const root = tree[0]!;
    expect(root.name).toBe("Root");
    expect(root.isFolder).toBe(true);
    expect(root.size).toBe(6300);
    // Folder "Subs" comes first, then files sorted alphabetically
    expect(root.children.map((c) => c.name)).toEqual([
      "Subs",
      "movie.mkv",
      "small.nfo",
    ]);
    expect(root.children[0]!.size).toBe(1200);
    expect(root.children[0]!.children.map((c) => c.name)).toEqual([
      "en.srt",
      "fr.srt",
    ]);
  });

  it("flattens visible file tree rows and omits descendants of collapsed folders", () => {
    const tree = buildFileTree([
      { path: "Root/Subs/en.srt", size: 500 },
      { path: "Root/Subs/fr.srt", size: 700 },
      { path: "Root/movie.mkv", size: 5000 },
    ]);

    const expanded = flattenVisibleFileTree(tree, new Set());
    expect(expanded.map((r) => `${r.depth}:${r.node.name}`)).toEqual([
      "0:Root",
      "1:Subs",
      "2:en.srt",
      "2:fr.srt",
      "1:movie.mkv",
    ]);

    const collapsedSubs = flattenVisibleFileTree(tree, new Set(["Root/Subs"]));
    expect(collapsedSubs.map((r) => `${r.depth}:${r.node.name}`)).toEqual([
      "0:Root",
      "1:Subs",
      "1:movie.mkv",
    ]);
  });

  it("precomputes descendantFileIndices and computes unwanted counts per folder in a single pass", () => {
    const tree = buildFileTree([
      { path: "Root/Subs/en.srt", size: 500 },
      { path: "Root/Subs/fr.srt", size: 700 },
      { path: "Root/movie.mkv", size: 5000 },
    ]);

    const root = tree[0]!;
    const subs = root.children[0]!;
    expect(root.descendantFileIndices).toEqual([0, 1, 2]);
    expect(subs.descendantFileIndices).toEqual([0, 1]);
    expect(collectDescendantFileIndices(root)).toEqual([0, 1, 2]);

    const counts = computeUnwantedCountByFolderPath(tree, new Set([0, 2]));
    expect(counts.get("Root/Subs")).toBe(1);
    expect(counts.get("Root")).toBe(2);

    const emptyCounts = computeUnwantedCountByFolderPath(tree, new Set());
    expect(emptyCounts.size).toBe(0);
  });
});
