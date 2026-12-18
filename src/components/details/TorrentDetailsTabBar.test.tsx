import { createRef } from "react";

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { TorrentDetailsTabBar } from "./TorrentDetailsTabBar";

describe("TorrentDetailsTabBar", () => {
  it("renders Overview and Files tabs with ARIA selection and file count", async () => {
    const user = userEvent.setup();
    const onSelectTab = vi.fn();
    const onTabKeyDown = vi.fn();

    render(
      <TorrentDetailsTabBar
        activeTab="overview"
        tabsPrefix="details"
        filesCount={14}
        overviewTabRef={createRef<HTMLButtonElement>()}
        filesTabRef={createRef<HTMLButtonElement>()}
        onSelectTab={onSelectTab}
        onTabKeyDown={onTabKeyDown}
      />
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

    await user.keyboard("{ArrowRight}");
    expect(onTabKeyDown).toHaveBeenCalled();
  });

  it("omits file count badge when filesCount is null or zero", () => {
    render(
      <TorrentDetailsTabBar
        activeTab="files"
        tabsPrefix="details"
        filesCount={0}
        overviewTabRef={createRef<HTMLButtonElement>()}
        filesTabRef={createRef<HTMLButtonElement>()}
        onSelectTab={vi.fn()}
        onTabKeyDown={vi.fn()}
      />
    );

    const filesTab = screen.getByRole("tab", { name: /Files/i });
    expect(filesTab).toHaveAttribute("aria-selected", "true");
    expect(filesTab).not.toHaveTextContent("(0)");
  });
});
