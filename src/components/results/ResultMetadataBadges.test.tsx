import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ResultMetadataBadges } from "./ResultMetadataBadges";

describe("ResultMetadataBadges", () => {
  it("renders interactive badges and split release group pill using ui-split-pill classes without target-min-hit on abutting buttons", () => {
    const onBadgeClick = vi.fn();
    const onReleaseGroupClick = vi.fn();
    const onBlockReleaseGroup = vi.fn();

    render(
      <ResultMetadataBadges
        badges={["1080p", "HEVC"]}
        releaseGroup="NTb"
        isFreeleech={true}
        liveStatus={{ label: "Seeding", tone: "success", title: "Active" }}
        onBadgeClick={onBadgeClick}
        onReleaseGroupClick={onReleaseGroupClick}
        onBlockReleaseGroup={onBlockReleaseGroup}
      />
    );

    const badgeBtn = screen.getByRole("button", { name: "1080p" });
    fireEvent.click(badgeBtn, { altKey: true });
    expect(onBadgeClick).toHaveBeenCalledWith("1080p", true);

    const groupBtn = screen.getByRole("button", { name: "-NTb" });
    const blockBtn = screen.getByRole("button", {
      name: "Block group NTb globally",
    });

    expect(groupBtn.parentElement).toHaveClass("ui-split-pill");
    expect(groupBtn).toHaveClass("ui-split-pill-action");
    expect(groupBtn).not.toHaveClass("target-min-hit");
    expect(blockBtn).toHaveClass("ui-split-pill-action");
    expect(blockBtn).not.toHaveClass("target-min-hit");

    fireEvent.click(groupBtn);
    expect(onReleaseGroupClick).toHaveBeenCalledWith("NTb", false);

    fireEvent.click(blockBtn);
    expect(onBlockReleaseGroup).toHaveBeenCalledWith("NTb");

    expect(screen.getByText("Freeleech")).toBeInTheDocument();
    expect(screen.getByText("Seeding")).toBeInTheDocument();
  });

  it("renders non-interactive badges when click handlers are omitted", () => {
    render(
      <ResultMetadataBadges
        badges={["2160p"]}
        releaseGroup="FLUX"
        isFreeleech={false}
        liveStatus={null}
      />
    );

    expect(screen.getByText("2160p")).toBeInTheDocument();
    expect(screen.getByText("-FLUX")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
