import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Tabs } from "@/components/ui/tabs";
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
    const onQueueSearchChange = vi.fn();
    const onSortKeyChange = vi.fn();

    render(
      <Tabs
        value="all"
        onValueChange={onSelectTab}
        idPrefix="queue"
        sharedPanel={true}
      >
        <DownloadQueueToolbar
          tabs={tabs}
          activeTab="all"
          queueSearch=""
          sortKey="added_desc"
          onQueueSearchChange={onQueueSearchChange}
          onSortKeyChange={onSortKeyChange}
        />
      </Tabs>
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

  it("renders capability-aware Category and Tag dropdowns and shows Labels for Transmission", async () => {
    const user = userEvent.setup();
    const onCategoryChange = vi.fn();
    const onTagChange = vi.fn();

    const { rerender } = render(
      <Tabs value="all" onValueChange={vi.fn()} idPrefix="q2" sharedPanel>
        <DownloadQueueToolbar
          tabs={tabs}
          activeTab="all"
          queueSearch=""
          sortKey="added_desc"
          onQueueSearchChange={vi.fn()}
          onSortKeyChange={vi.fn()}
          supportsCategories={true}
          supportsTags={true}
          tagLabel="Tags"
          categories={["movies", "tv"]}
          tags={["4k", "jackett"]}
          selectedCategory=""
          selectedTag=""
          onCategoryChange={onCategoryChange}
          onTagChange={onTagChange}
        />
      </Tabs>
    );

    const categorySelect = screen.getByRole("combobox", {
      name: /Filter download queue by category/i,
    });
    const tagSelect = screen.getByRole("combobox", {
      name: /Filter download queue by tag/i,
    });

    await user.selectOptions(categorySelect, "movies");
    expect(onCategoryChange).toHaveBeenCalledWith("movies");

    await user.selectOptions(tagSelect, "4k");
    expect(onTagChange).toHaveBeenCalledWith("4k");

    // Transmission: hides Category and shows Labels
    rerender(
      <Tabs value="all" onValueChange={vi.fn()} idPrefix="q2" sharedPanel>
        <DownloadQueueToolbar
          tabs={tabs}
          activeTab="all"
          queueSearch=""
          sortKey="added_desc"
          onQueueSearchChange={vi.fn()}
          onSortKeyChange={vi.fn()}
          supportsCategories={false}
          supportsTags={true}
          tagLabel="Labels"
          categories={[]}
          tags={["linux"]}
          selectedCategory=""
          selectedTag=""
          onCategoryChange={onCategoryChange}
          onTagChange={onTagChange}
        />
      </Tabs>
    );

    expect(
      screen.queryByRole("combobox", {
        name: /Filter download queue by category/i,
      })
    ).not.toBeInTheDocument();
    expect(screen.getByText("Labels")).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: /Filter download queue by label/i })
    ).toBeInTheDocument();
  });
});
