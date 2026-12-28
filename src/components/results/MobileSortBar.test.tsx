import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MobileSortBar } from "./MobileSortBar";

describe("MobileSortBar", () => {
  it("renders select-all state including indeterminate and toggles selection", () => {
    const onToggleSelectAll = vi.fn();
    const { rerender } = render(
      <MobileSortBar
        allVisibleSelected={false}
        someVisibleSelected={true}
        onToggleSelectAll={onToggleSelectAll}
        sortField="Seeders"
        sortDirection="desc"
        onSortSelect={vi.fn()}
      />
    );

    const checkbox = screen.getByRole("checkbox", {
      name: "Select all visible results",
    }) as HTMLInputElement;
    expect(checkbox.checked).toBe(false);
    expect(checkbox.indeterminate).toBe(true);

    fireEvent.click(checkbox);
    expect(onToggleSelectAll).toHaveBeenCalledTimes(1);

    rerender(
      <MobileSortBar
        allVisibleSelected={true}
        someVisibleSelected={false}
        onToggleSelectAll={onToggleSelectAll}
        sortField="Seeders"
        sortDirection="asc"
        onSortSelect={vi.fn()}
      />
    );

    expect(checkbox.checked).toBe(true);
    expect(checkbox.indeterminate).toBe(false);
  });

  it("renders quality profile selector only for BestMatch and handles preset changes", () => {
    const onQualityPresetChange = vi.fn();
    const { rerender } = render(
      <MobileSortBar
        allVisibleSelected={false}
        someVisibleSelected={false}
        onToggleSelectAll={vi.fn()}
        sortField="BestMatch"
        sortDirection="desc"
        onSortSelect={vi.fn()}
        qualityPreset="balanced_1080p"
        onQualityPresetChange={onQualityPresetChange}
      />
    );

    const select = screen.getByLabelText("Quality ranking profile");
    expect(select).toHaveValue("balanced_1080p");

    fireEvent.change(select, { target: { value: "4k_hdr" } });
    expect(onQualityPresetChange).toHaveBeenCalledWith("4k_hdr");

    rerender(
      <MobileSortBar
        allVisibleSelected={false}
        someVisibleSelected={false}
        onToggleSelectAll={vi.fn()}
        sortField="Size"
        sortDirection="desc"
        onSortSelect={vi.fn()}
        qualityPreset="balanced_1080p"
        onQualityPresetChange={onQualityPresetChange}
      />
    );

    expect(
      screen.queryByLabelText("Quality ranking profile")
    ).not.toBeInTheDocument();
  });

  it("toggles group-by-quality and row density controls", () => {
    const onToggleGroupByQuality = vi.fn();
    const onToggleRowDensity = vi.fn();
    const { rerender } = render(
      <MobileSortBar
        allVisibleSelected={false}
        someVisibleSelected={false}
        onToggleSelectAll={vi.fn()}
        sortField="Seeders"
        sortDirection="desc"
        onSortSelect={vi.fn()}
        groupByQuality={false}
        onToggleGroupByQuality={onToggleGroupByQuality}
        rowDensity="comfortable"
        onToggleRowDensity={onToggleRowDensity}
      />
    );

    const groupBtn = screen.getByRole("button", { name: "Group by quality" });
    expect(groupBtn).toHaveAttribute("aria-pressed", "false");
    expect(groupBtn).toHaveAttribute("title", "Group results by quality tier");
    fireEvent.click(groupBtn);
    expect(onToggleGroupByQuality).toHaveBeenCalledTimes(1);

    const densityBtn = screen.getByRole("button", {
      name: "Compact row density",
    });
    expect(densityBtn).toHaveAttribute("aria-pressed", "false");
    expect(densityBtn).toHaveAttribute(
      "title",
      "Switch to compact row density"
    );
    fireEvent.click(densityBtn);
    expect(onToggleRowDensity).toHaveBeenCalledTimes(1);

    rerender(
      <MobileSortBar
        allVisibleSelected={false}
        someVisibleSelected={false}
        onToggleSelectAll={vi.fn()}
        sortField="Seeders"
        sortDirection="desc"
        onSortSelect={vi.fn()}
        groupByQuality={true}
        onToggleGroupByQuality={onToggleGroupByQuality}
        rowDensity="compact"
        onToggleRowDensity={onToggleRowDensity}
      />
    );

    expect(groupBtn).toHaveAttribute("aria-pressed", "true");
    expect(groupBtn).toHaveAttribute("title", "Switch to flat results list");
    expect(densityBtn).toHaveAttribute("aria-pressed", "true");
    expect(densityBtn).toHaveAttribute(
      "title",
      "Switch to comfortable row density"
    );
  });

  it("forwards sort selection from MobileSortModal to onSortSelect", () => {
    const onSortSelect = vi.fn();
    render(
      <MobileSortBar
        allVisibleSelected={false}
        someVisibleSelected={false}
        onToggleSelectAll={vi.fn()}
        sortField="Seeders"
        sortDirection="desc"
        onSortSelect={onSortSelect}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Seeds/i }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Size" }));

    expect(onSortSelect).toHaveBeenCalledWith("Size", "desc");
  });
});
