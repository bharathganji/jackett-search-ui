import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type {
  DownloadClientsSnapshot,
  DownloadQueueSnapshot,
} from "@/components/lazy/DownloadsSubsystemController";
import {
  DownloadsProvider,
  useDownloadsActions,
} from "@/contexts/DownloadsContext";
import type { DownloadClientInfo } from "@/lib/api";

import { HeaderDownloadControls } from "./HeaderDownloadControls";

const clientInfo: DownloadClientInfo = {
  id: "qb-main",
  type: "qbittorrent",
  name: "qBittorrent",
  configured: true,
  reachable: true,
  categories: ["movies"],
  category_save_paths: {},
  available_tags: [],
  default_save_path: "/downloads",
  default_category: null,
  default_tags: [],
  default_paused: false,
  supports_categories: true,
  supports_tags: true,
  supports_paused: true,
  supports_save_path: true,
};

describe("HeaderDownloadControls", () => {
  it("reads active client and queue counts from DownloadsContext", async () => {
    let actionsRef: ReturnType<typeof useDownloadsActions> = null;
    function Publisher() {
      actionsRef = useDownloadsActions();
      return null;
    }

    render(
      <DownloadsProvider initialMounted={true}>
        <Publisher />
        <HeaderDownloadControls />
      </DownloadsProvider>
    );

    act(() => {
      actionsRef?.publishClientsSlice({
        downloadClientsState: {
          clients: [clientInfo],
          activeClient: clientInfo,
          selectedClientId: "qb-main",
          setSelectedClientId: vi.fn(),
          category: "",
          setCategory: vi.fn(),
          paused: false,
          setPaused: vi.fn(),
          tags: [],
          setTags: vi.fn(),
          savePath: "",
          setSavePath: vi.fn(),
          activeRoutingRules: {},
          setRoutingRule: vi.fn(),
          clearAllRoutingRules: vi.fn(),
          refreshing: false,
          error: null,
          refreshClients: vi.fn(),
          hasRemoteClient: true,
        } as unknown as DownloadClientsSnapshot,
        downloadRouting: undefined,
      });
      actionsRef?.publishQueueSlice({
        torrents: [{ info_hash: "a" }, { info_hash: "b" }],
        downloadingCount: 1,
      } as unknown as DownloadQueueSnapshot);
    });

    expect(
      await screen.findByRole("button", { name: /queue.*1 active.*2 total/i })
    ).toBeInTheDocument();
  });
});
