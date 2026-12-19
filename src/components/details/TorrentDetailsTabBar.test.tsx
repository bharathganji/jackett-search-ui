import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Tabs } from "@/components/ui/tabs";

import { TorrentDetailsTabBar } from "./TorrentDetailsTabBar";

describe("TorrentDetailsTabBar", () => {
  it("renders Overview and Files tabs with ARIA selection and file count", async () => {
    const user = userEvent.setup();
    const onSelectTab = vi.fn();

    render(
      <Tabs value="overview" onValueChange={onSelectTab} idPrefix="details">
        <TorrentDetailsTabBar activeTab="overview" filesCount={14} />
      </Tabs>
    );

    const overviewTab = screen.getByRole("tab", { name: /Overview/i });
    const filesTab = screen.getByRole("tab", { name: /Files/i });

    expect(overviewTab).toHaveAttribute("aria-selected", "true");
    expect(overviewTab).toHaveAttribute("tabindex", "0");
    expect(filesTab).toHaveAttribute("aria-selected", "false");
    expect(filesTab).toHaveAttribute("tabindex", "-1");
    expect(filesTab).toHaveTextContent("(14)");

    await user.click(filesTab);
    expect(onSelectTab).toHaveBeenCalledWith("files");

    overviewTab.focus();
    await user.keyboard("{ArrowRight}");
    expect(onSelectTab).toHaveBeenCalledWith("files");
  });

  it("omits file count badge when filesCount is null or zero", () => {
    render(
      <Tabs value="files" onValueChange={vi.fn()} idPrefix="details">
        <TorrentDetailsTabBar activeTab="files" filesCount={0} />
      </Tabs>
    );

    const filesTab = screen.getByRole("tab", { name: /Files/i });
    expect(filesTab).toHaveAttribute("aria-selected", "true");
    expect(filesTab).not.toHaveTextContent("(0)");
  });
});
