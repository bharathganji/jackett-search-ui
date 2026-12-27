import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import * as api from "@/lib/api";
import { toast } from "@/lib/toast";
import type { JackettSearchResult } from "@/types/search";

import { useDownloadTorrentSender } from "./useDownloadTorrentSender";

const client: api.DownloadClientInfo = {
  id: "qbit",
  name: "qBittorrent",
  type: "qbittorrent",
  configured: true,
  reachable: true,
  category_save_paths: {},
  available_tags: [],
  default_save_path: null,
  default_category: null,
  supports_categories: true,
  supports_tags: true,
  supports_paused: true,
  supports_save_path: true,
  default_paused: false,
  default_tags: [],
  categories: [],
};

const sampleResult: JackettSearchResult = {
  Title: "Ubuntu 24.04",
  Size: 1024,
  Seeders: 50,
  Leechers: 10,
  IndexerId: "1337x",
  Link: "https://example.test/ubuntu-24.04",
  InfoHash: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  Year: 2024,
  Details: "https://example.test/ubuntu-24.04",
  MagnetUri: "magnet:?xt=urn:btih:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
};

describe("useDownloadTorrentSender", () => {
  it("sends a single torrent and records its sent key", async () => {
    const sendSpy = vi.spyOn(api, "sendToDownloadClient").mockResolvedValue({
      client_id: "qbit",
      queued: 1,
      duplicates: 0,
      failed: 0,
      results: [
        {
          index: 0,
          id: null,
          title: "Ubuntu 24.04",
          status: "queued",
          error: null,
        },
      ],
    });
    const successSpy = vi.spyOn(toast, "success");
    const onAfterSend = vi.fn();

    const { result } = renderHook(() =>
      useDownloadTorrentSender({
        activeClient: client,
        destinationPrefs: {
          category: "",
          paused: null,
          tags: null,
          savePath: "",
        },
        activeRoutingRules: {},
        onAfterSend,
      })
    );

    let ok = false;
    await act(async () => {
      ok = await result.current.sendSingle(sampleResult, "custom-key");
    });

    expect(ok).toBe(true);
    expect(sendSpy).toHaveBeenCalledTimes(1);
    expect(successSpy).toHaveBeenCalled();
    expect(onAfterSend).toHaveBeenCalledTimes(1);
    expect(result.current.sentKeys.has("custom-key")).toBe(true);
  });

  it("rejects sendSingle when no client is configured", async () => {
    const errSpy = vi.spyOn(toast, "error");
    const { result } = renderHook(() =>
      useDownloadTorrentSender({
        activeClient: null,
        destinationPrefs: {
          category: "",
          paused: null,
          tags: null,
          savePath: "",
        },
        activeRoutingRules: {},
      })
    );

    let ok = true;
    await act(async () => {
      ok = await result.current.sendSingle(sampleResult);
    });
    expect(ok).toBe(false);
    expect(errSpy).toHaveBeenCalledWith("No download client is configured");
  });
});
