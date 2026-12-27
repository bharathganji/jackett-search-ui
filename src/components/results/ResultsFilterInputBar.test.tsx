import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ResultsFilterInputBar } from "./ResultsFilterInputBar";

describe("ResultsFilterInputBar", () => {
  it("clears filter text, removes exclusion chips, and triggers clear all", async () => {
    const user = userEvent.setup();
    const onFilterInputChange = vi.fn();
    const onClearAllFilters = vi.fn();

    render(
      <ResultsFilterInputBar
        filterInput="dune -cam -ts"
        onFilterInputChange={onFilterInputChange}
        filterInputRef={{ current: null }}
        isFiltering={false}
        isAnyFilterActive={true}
        onClearAllFilters={onClearAllFilters}
        exclusions={["cam", "ts"]}
      />
    );

    await user.click(
      screen.getByRole("button", { name: /Remove exclusion -cam/i })
    );
    expect(onFilterInputChange).toHaveBeenCalledWith("dune -ts");

    await user.click(
      screen.getByRole("button", { name: /Clear filter text/i })
    );
    expect(onFilterInputChange).toHaveBeenCalledWith("");

    await user.click(
      screen.getByRole("button", { name: /Clear all filters/i })
    );
    expect(onClearAllFilters).toHaveBeenCalledTimes(1);
  });

  it("hides clear buttons when filter is empty and inactive", () => {
    render(
      <ResultsFilterInputBar
        filterInput=""
        onFilterInputChange={vi.fn()}
        filterInputRef={{ current: null }}
        isFiltering={true}
        isAnyFilterActive={false}
        onClearAllFilters={vi.fn()}
        exclusions={[]}
      />
    );

    expect(
      screen.queryByRole("button", { name: /Clear filter text/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Clear all filters/i })
    ).not.toBeInTheDocument();
  });
});
