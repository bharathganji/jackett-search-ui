import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ResultsTableHeader } from "./ResultsTableHeader";

describe("ResultsTableHeader", () => {
  it("exposes aria-sort states, indeterminate select-all checkbox, and invokes sort callbacks", async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();
    const onToggleSelectAll = vi.fn();

    render(
      <table>
        <thead>
          <ResultsTableHeader
            sortField="Size"
            sortDirection="asc"
            onSort={onSort}
            allSelected={false}
            someSelected={true}
            onToggleSelectAll={onToggleSelectAll}
          />
        </thead>
      </table>
    );

    const checkbox = screen.getByRole("checkbox", {
      name: /select all visible results/i,
    }) as HTMLInputElement;
    expect(checkbox.indeterminate).toBe(true);

    await user.click(checkbox);
    expect(onToggleSelectAll).toHaveBeenCalledTimes(1);

    const headers = screen.getAllByRole("columnheader");
    expect(headers[1]).toHaveAttribute("aria-sort", "none");
    expect(headers[2]).toHaveAttribute("aria-sort", "none");
    expect(headers[3]).toHaveAttribute("aria-sort", "ascending");

    await user.click(screen.getByRole("button", { name: /title/i }));
    await user.click(screen.getByRole("button", { name: /seeds/i }));
    await user.click(screen.getByRole("button", { name: /size/i }));
    await user.click(screen.getByRole("button", { name: /indexer/i }));

    expect(onSort.mock.calls.map((c) => c[0])).toEqual([
      "Title",
      "Seeders",
      "Size",
      "IndexerId",
    ]);
  });
});
