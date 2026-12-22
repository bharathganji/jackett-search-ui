import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ResultsToolbarHeader } from "./ResultsToolbarHeader";

describe("ResultsToolbarHeader", () => {
  it("renders sort controls, quality preset selector, stable Compact density toggle, and action buttons", async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();
    const onQualityPresetChange = vi.fn();
    const onToggleRowDensity = vi.fn();
    const onToggleSaveSearchForm = vi.fn();
    const onCopySearchLink = vi.fn();
    const onOpenShortcuts = vi.fn();

    render(
      <ResultsToolbarHeader
        headingId="results-title"
        isAnyFilterActive={true}
        totalResults={5}
        unfilteredCount={20}
        isMobile={false}
        sortField="BestMatch"
        sortDirection="desc"
        qualityPreset="balanced_1080p"
        onQualityPresetChange={onQualityPresetChange}
        rowDensity="comfortable"
        onToggleRowDensity={onToggleRowDensity}
        hasPublishDates={true}
        selectedIndexerFilterCount={2}
        hasSaveSearch={true}
        searchSaved={false}
        saveSearchBtnRef={{ current: null }}
        onToggleSaveSearchForm={onToggleSaveSearchForm}
        hasCopySearchLink={true}
        linkCopied={false}
        onCopySearchLink={onCopySearchLink}
        shortcutsBtnRef={{ current: null }}
        onOpenShortcuts={onOpenShortcuts}
        onSort={onSort}
      />
    );

    expect(screen.getByText(/Showing 5 of 20/i)).toBeInTheDocument();
    expect(screen.getByText(/2 indexers filtered/i)).toBeInTheDocument();

    const densityBtn = screen.getByRole("button", {
      name: /compact row density/i,
    });
    expect(densityBtn).toHaveAttribute("aria-pressed", "false");
    await user.click(densityBtn);
    expect(onToggleRowDensity).toHaveBeenCalledTimes(1);

    await user.selectOptions(
      screen.getByLabelText(/quality ranking preset/i),
      "4k_hdr"
    );
    expect(onQualityPresetChange).toHaveBeenCalledWith("4k_hdr");

    await user.click(screen.getByRole("button", { name: /Relevance/i }));
    expect(onSort).toHaveBeenCalledWith("Relevance");

    await user.click(screen.getByRole("button", { name: /Save search/i }));
    expect(onToggleSaveSearchForm).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /Copy search link/i }));
    expect(onCopySearchLink).toHaveBeenCalledTimes(1);

    await user.click(
      screen.getByRole("button", { name: /Keyboard shortcuts/i })
    );
    expect(onOpenShortcuts).toHaveBeenCalledTimes(1);
  });

  it("keeps blocked Mark seen focusable with aria-disabled, aria-describedby, and a dismissible status popover when canMarkSavedSearchSeen is false", async () => {
    const user = userEvent.setup();
    const onMarkSavedSearchSeen = vi.fn();

    const { rerender } = render(
      <ResultsToolbarHeader
        headingId="results-title"
        isAnyFilterActive={false}
        totalResults={5}
        unfilteredCount={5}
        isMobile={false}
        sortField="Seeders"
        sortDirection="desc"
        hasPublishDates={false}
        selectedIndexerFilterCount={0}
        hasSaveSearch={false}
        searchSaved={false}
        saveSearchBtnRef={{ current: null }}
        onToggleSaveSearchForm={vi.fn()}
        hasCopySearchLink={false}
        linkCopied={false}
        onCopySearchLink={vi.fn()}
        shortcutsBtnRef={{ current: null }}
        onOpenShortcuts={vi.fn()}
        onSort={vi.fn()}
        hasSavedSearchBaseline={true}
        canMarkSavedSearchSeen={false}
        unseenCount={3}
        onToggleNewOnly={vi.fn()}
        onMarkSavedSearchSeen={onMarkSavedSearchSeen}
      />
    );

    const markSeenBtn = screen.getByRole("button", { name: /^mark seen$/i });
    expect(markSeenBtn).not.toBeDisabled();
    expect(markSeenBtn).toHaveAttribute("aria-disabled", "true");
    expect(markSeenBtn).toHaveAttribute("aria-expanded", "false");
    expect(markSeenBtn).toHaveAttribute(
      "title",
      "All indexers must finish cleanly before updating the baseline"
    );

    const descId = markSeenBtn.getAttribute("aria-describedby");
    expect(descId).toBeTruthy();
    expect(document.getElementById(descId!)).toHaveTextContent(
      "All indexers must finish cleanly before updating the baseline"
    );

    markSeenBtn.focus();
    expect(document.activeElement).toBe(markSeenBtn);

    // Activating blocked Mark seen opens status popover without calling onMarkSavedSearchSeen
    await user.click(markSeenBtn);
    expect(onMarkSavedSearchSeen).not.toHaveBeenCalled();
    expect(markSeenBtn).toHaveAttribute("aria-expanded", "true");
    const dialog = screen.getByRole("dialog", {
      name: "Mark seen unavailable",
    });
    expect(dialog).toHaveTextContent(
      "All indexers must finish cleanly before updating the baseline"
    );

    // Escape closes popover and restores focus to Mark seen
    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("dialog", { name: "Mark seen unavailable" })
    ).not.toBeInTheDocument();
    expect(document.activeElement).toBe(markSeenBtn);

    rerender(
      <ResultsToolbarHeader
        headingId="results-title"
        isAnyFilterActive={false}
        totalResults={5}
        unfilteredCount={5}
        isMobile={false}
        sortField="Seeders"
        sortDirection="desc"
        hasPublishDates={false}
        selectedIndexerFilterCount={0}
        hasSaveSearch={false}
        searchSaved={false}
        saveSearchBtnRef={{ current: null }}
        onToggleSaveSearchForm={vi.fn()}
        hasCopySearchLink={false}
        linkCopied={false}
        onCopySearchLink={vi.fn()}
        shortcutsBtnRef={{ current: null }}
        onOpenShortcuts={vi.fn()}
        onSort={vi.fn()}
        hasSavedSearchBaseline={true}
        canMarkSavedSearchSeen={true}
        unseenCount={3}
        onToggleNewOnly={vi.fn()}
        onMarkSavedSearchSeen={onMarkSavedSearchSeen}
      />
    );

    const enabledBtn = screen.getByRole("button", { name: /^mark seen$/i });
    expect(enabledBtn).not.toBeDisabled();
    expect(enabledBtn).not.toHaveAttribute("aria-disabled");
    await user.click(enabledBtn);
    expect(onMarkSavedSearchSeen).toHaveBeenCalledTimes(1);
  });
});
