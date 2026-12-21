import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { DownloadClientInfo } from "@/lib/api";

import { HeaderActiveDownloadControls } from "./HeaderActiveDownloadControls";

const sampleClient: DownloadClientInfo = {
  id: "qbit-1",
  name: "qBittorrent",
  type: "qbittorrent",
  configured: true,
  reachable: true,
  categories: ["movies"],
  category_save_paths: {},
  available_tags: [],
  default_save_path: null,
  default_category: null,
  default_tags: [],
  default_paused: false,
  supports_categories: true,
  supports_tags: true,
  supports_paused: true,
  supports_save_path: true,
};

describe("HeaderActiveDownloadControls", () => {
  it("renders the active download client trigger and queue button", () => {
    const onOpenQueue = vi.fn();

    render(
      <HeaderActiveDownloadControls
        clients={[sampleClient]}
        activeClient={sampleClient}
        selectedClientId="qbit-1"
        onSelectClient={vi.fn()}
        category=""
        onCategoryChange={vi.fn()}
        paused={false}
        onPausedChange={vi.fn()}
        tags={[]}
        savePath=""
        refreshing={false}
        error={null}
        hasRemoteClient={true}
        onOpenDownloadsQueue={onOpenQueue}
        downloadsActiveCount={2}
        downloadsTotalCount={5}
      />
    );

    expect(screen.getByText("qBittorrent")).toBeInTheDocument();
    const queueBtn = screen.getByRole("button", { name: /queue/i });
    expect(queueBtn).toHaveTextContent("2");
    fireEvent.click(queueBtn);
    expect(onOpenQueue).toHaveBeenCalledTimes(1);
  });
});
