import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { DownloadTorrentItem } from "@/lib/api";

import { useDownloadQueueSelection } from "./useDownloadQueueSelection";

function makeTorrent(hash: string, name: string): DownloadTorrentItem {
  return {
    info_hash: hash,
    name,
    state: "downloading",
    progress: 0.5,
    size: 1024,
    download_speed: 100,
    upload_speed: 0,
    eta: 60,
    category: null,
    tags: [],
    save_path: null,
    added_on: 1700000000,
  };
}

describe("useDownloadQueueSelection", () => {
  const torrents = [
    makeTorrent("AAA111", "Torrent A"),
    makeTorrent("BBB222", "Torrent B"),
  ];

  it("tracks active selected hashes and enforces mutual exclusion between item and bulk remove confirmations", () => {
    const { result } = renderHook((props) => useDownloadQueueSelection(props), {
      initialProps: { open: true, clientName: "qBittorrent", torrents },
    });

    act(() => {
      result.current.toggleSelect("AAA111");
    });
    expect(result.current.activeSelectedHashes).toEqual(["AAA111"]);

    act(() => {
      result.current.toggleBulkConfirmRemove();
    });
    expect(result.current.confirmingBulkRemove).toBe(true);
    expect(result.current.confirmRemoveHash).toBeNull();

    act(() => {
      result.current.toggleItemConfirmRemove("aaa111");
    });
    expect(result.current.confirmRemoveHash).toBe("aaa111");
    expect(result.current.confirmingBulkRemove).toBe(false);

    act(() => {
      result.current.toggleBulkConfirmRemove();
    });
    expect(result.current.confirmingBulkRemove).toBe(true);
    expect(result.current.confirmRemoveHash).toBeNull();
  });

  it("disarms bulk confirmation when selection changes or drops to zero", () => {
    const { result, rerender } = renderHook(
      (props) => useDownloadQueueSelection(props),
      {
        initialProps: { open: true, clientName: "qBittorrent", torrents },
      }
    );

    act(() => {
      result.current.toggleSelect("AAA111");
      result.current.toggleBulkConfirmRemove();
    });
    expect(result.current.confirmingBulkRemove).toBe(true);

    // Changing selection disarms bulk confirmation
    act(() => {
      result.current.toggleSelect("BBB222");
    });
    expect(result.current.confirmingBulkRemove).toBe(false);

    // Re-arm and remove all matching torrents from live list
    act(() => {
      result.current.toggleBulkConfirmRemove();
    });
    expect(result.current.confirmingBulkRemove).toBe(true);

    rerender({ open: true, clientName: "qBittorrent", torrents: [] });
    expect(result.current.activeSelectedHashes).toEqual([]);
    expect(result.current.confirmingBulkRemove).toBe(false);
  });

  it("resets all state when drawer closes or clientName changes", () => {
    const { result, rerender } = renderHook(
      (props) => useDownloadQueueSelection(props),
      {
        initialProps: { open: true, clientName: "qBittorrent", torrents },
      }
    );

    act(() => {
      result.current.toggleSelect("AAA111");
      result.current.toggleItemConfirmRemove("aaa111");
    });

    rerender({ open: false, clientName: "qBittorrent", torrents });
    expect(result.current.activeSelectedHashes).toEqual([]);
    expect(result.current.confirmRemoveHash).toBeNull();

    rerender({ open: true, clientName: "qBittorrent", torrents });
    act(() => {
      result.current.toggleSelect("BBB222");
      result.current.toggleBulkConfirmRemove();
    });

    rerender({ open: true, clientName: "Transmission", torrents });
    expect(result.current.activeSelectedHashes).toEqual([]);
    expect(result.current.confirmingBulkRemove).toBe(false);
  });

  it("prunes deleted hash from selectedHashes on single-item removal", () => {
    const { result } = renderHook((props) => useDownloadQueueSelection(props), {
      initialProps: { open: true, clientName: "qBittorrent", torrents },
    });

    act(() => {
      result.current.toggleSelect("AAA111");
      result.current.toggleSelect("BBB222");
      result.current.toggleItemConfirmRemove("aaa111");
    });

    act(() => {
      result.current.pruneRemovedHash("aaa111");
    });

    expect(result.current.activeSelectedHashes).toEqual(["BBB222"]);
    expect(result.current.confirmRemoveHash).toBeNull();
  });

  it("supports selectAllVisible, deselectAllVisible, and scopes activeSelectedHashes to visibleTorrents", () => {
    const allTorrents = [
      makeTorrent("AAA111", "Torrent A"),
      makeTorrent("BBB222", "Torrent B"),
      makeTorrent("CCC333", "Torrent C"),
    ];
    const { result, rerender } = renderHook(
      (props) => useDownloadQueueSelection(props),
      {
        initialProps: {
          open: true,
          clientName: "qBittorrent",
          clientId: "qb-1",
          torrents: allTorrents,
          visibleTorrents: [allTorrents[0]!, allTorrents[1]!],
        },
      }
    );

    act(() => {
      result.current.selectAllVisible();
    });
    expect(result.current.activeSelectedHashes).toEqual(["AAA111", "BBB222"]);

    // Narrow visibleTorrents to only BBB222; AAA111 must not be in activeSelectedHashes
    rerender({
      open: true,
      clientName: "qBittorrent",
      clientId: "qb-1",
      torrents: allTorrents,
      visibleTorrents: [allTorrents[1]!],
    });
    expect(result.current.activeSelectedHashes).toEqual(["BBB222"]);

    act(() => {
      result.current.deselectAllVisible();
    });
    expect(result.current.activeSelectedHashes).toEqual([]);

    // Switching clientId resets selection even if clientName is unchanged
    act(() => {
      result.current.selectAllVisible();
    });
    expect(result.current.activeSelectedHashes).toEqual(["BBB222"]);

    rerender({
      open: true,
      clientName: "qBittorrent",
      clientId: "qb-2",
      torrents: allTorrents,
      visibleTorrents: [allTorrents[1]!],
    });
    expect(result.current.activeSelectedHashes).toEqual([]);
  });

  it("preserves activeSelectedHashes reference across stat-only polls with identical hash sets", () => {
    const initialTorrents = [
      makeTorrent("AAA111", "Torrent A"),
      makeTorrent("BBB222", "Torrent B"),
    ];
    const { result, rerender } = renderHook(
      (props) => useDownloadQueueSelection(props),
      {
        initialProps: {
          open: true,
          clientName: "qBittorrent",
          clientId: "qb-1",
          torrents: initialTorrents,
          visibleTorrents: initialTorrents,
        },
      }
    );

    const emptyRef = result.current.activeSelectedHashes;
    act(() => {
      result.current.toggleSelect("AAA111");
    });
    const selectedRef = result.current.activeSelectedHashes;
    expect(selectedRef).toEqual(["AAA111"]);

    // Simulate a poll where torrent objects are replaced with updated speeds/progress, same hashes
    const polledTorrents = [
      { ...initialTorrents[0]!, download_speed: 999, progress: 0.75 },
      { ...initialTorrents[1]!, download_speed: 420, progress: 0.6 },
    ];
    rerender({
      open: true,
      clientName: "qBittorrent",
      clientId: "qb-1",
      torrents: polledTorrents,
      visibleTorrents: polledTorrents,
    });

    expect(result.current.activeSelectedHashes).toBe(selectedRef);

    act(() => {
      result.current.clearSelection();
    });
    expect(result.current.activeSelectedHashes).toBe(emptyRef);
  });
});
