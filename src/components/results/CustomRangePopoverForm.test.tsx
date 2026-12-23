import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import type { StructuredFacetFilters } from "@/types/search";

import { CustomRangePopoverForm } from "./CustomRangePopoverForm";

describe("CustomRangePopoverForm", () => {
  it("validates min/max bounds, applies custom values, and clears ranges", async () => {
    const user = userEvent.setup();
    let latest: StructuredFacetFilters = {
      ...DEFAULT_FACET_FILTERS,
      minGB: 5,
      maxGB: 25,
      minSeeders: 10,
    };
    const onFacetsChange = vi.fn(
      (
        updater:
          | StructuredFacetFilters
          | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
      ) => {
        latest = typeof updater === "function" ? updater(latest) : updater;
      }
    );
    const onClose = vi.fn();

    render(
      <CustomRangePopoverForm
        facets={latest}
        onFacetsChange={onFacetsChange}
        onClose={onClose}
      />
    );

    const minGb = screen.getByLabelText(/min size \(gb\)/i);
    const maxGb = screen.getByLabelText(/max size \(gb\)/i);

    await user.clear(minGb);
    await user.type(minGb, "30");
    expect(screen.getByRole("alert")).toHaveTextContent(
      /min size cannot exceed max size/i
    );
    expect(screen.getByRole("button", { name: /^apply$/i })).toBeDisabled();

    await user.clear(maxGb);
    await user.type(maxGb, "40");
    await user.click(screen.getByRole("button", { name: /^apply$/i }));
    expect(latest.minGB).toBe(30);
    expect(latest.maxGB).toBe(40);
    expect(onClose).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /^clear$/i }));
    expect(latest.minGB).toBeNull();
    expect(latest.maxGB).toBeNull();
    expect(latest.minSeeders).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
