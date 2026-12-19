import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SavedSearchRunnerBar } from "./SavedSearchRunnerBar";

describe("SavedSearchRunnerBar", () => {
  it("renders contextual check button label and invokes onRunBatch", () => {
    const onRunBatch = vi.fn();
    const { rerender } = render(
      <SavedSearchRunnerBar
        visibleCount={4}
        selectedCollection={null}
        selectedTag={null}
        hasSearchText={false}
        running={false}
        completed={0}
        total={0}
        onRunBatch={onRunBatch}
        onCancel={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Check all \(4\)/i }));
    expect(onRunBatch).toHaveBeenCalledTimes(1);

    rerender(
      <SavedSearchRunnerBar
        visibleCount={2}
        selectedCollection="Movies"
        selectedTag={null}
        hasSearchText={false}
        running={false}
        completed={0}
        total={0}
        onRunBatch={onRunBatch}
        onCancel={vi.fn()}
      />
    );
    expect(
      screen.getByRole("button", { name: /Check Movies \(2\)/i })
    ).toBeInTheDocument();
  });

  it("renders progress and Cancel button while running", () => {
    const onCancel = vi.fn();
    render(
      <SavedSearchRunnerBar
        visibleCount={3}
        selectedCollection={null}
        selectedTag={null}
        hasSearchText={false}
        running={true}
        completed={1}
        total={3}
        onRunBatch={vi.fn()}
        onCancel={onCancel}
      />
    );

    expect(screen.getByText(/Checking 1 of 3/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Cancel/i }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
