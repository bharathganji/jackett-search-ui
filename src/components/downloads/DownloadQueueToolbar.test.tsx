import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { QueueFilterTab } from "@/lib/downloadQueueUtils";

import { DownloadQueueToolbar } from "./DownloadQueueToolbar";

describe("DownloadQueueToolbar", () => {
  const tabs: { id: QueueFilterTab; label: string; count: number }[] = [
    { id: "all", label: "All", count: 5 },
    { id: "downloading", label: "Downloading", count: 2 },
    { id: "paused", label: "Paused", count: 1 },
    { id: "seeding", label: "Seeding", count: 2 },
    { id: "error", label: "Errors", count: 0 },
  ];

  it("renders filter tabs, search input, and sort select and handles changes", async () => {
    const user = userEvent.setup();
    const onSelectTab = vi.fn();
    const onTabKeyDown = vi.fn();
    const onQueueSearchChange = vi.fn();
    const onSortKeyChange = vi.fn();
    const tabRefs = {
      current: {
        all: null,
        downloading: null,
        paused: null,
        seeding: null,
        error: null,
      },
    };

    render(
      <DownloadQueueToolbar
        tabs={tabs}
        activeTab="all"
        tabsPrefix="queue"
        panelId="queue-panel"
        tabRefs={tabRefs}
        queueSearch=""
        sortKey="added_desc"
        onSelectTab={onSelectTab}
        onTabKeyDown={onTabKeyDown}
        onQueueSearchChange={onQueueSearchChange}
        onSortKeyChange={onSortKeyChange}
      />
    );

    const allTab = screen.getByRole("tab", { name: /All\s*5/i });
    const downloadingTab = screen.getByRole("tab", {
      name: /Downloading\s*2/i,
    });
    expect(allTab).toHaveAttribute("aria-selected", "true");
    expect(downloadingTab).toHaveAttribute("aria-selected", "false");

    await user.click(downloadingTab);
    expect(onSelectTab).toHaveBeenCalledWith("downloading");

    await user.type(
      screen.getByRole("searchbox", { name: /Filter download queue by name/i }),
      "ubuntu"
    );
    expect(onQueueSearchChange).toHaveBeenCalled();

    await user.selectOptions(
      screen.getByRole("combobox", { name: /Sort download queue/i }),
      "speed_desc"
    );
    expect(onSortKeyChange).toHaveBeenCalledWith("speed_desc");
  });
});
