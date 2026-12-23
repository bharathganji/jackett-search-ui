import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import type { StructuredFacetFilters } from "@/types/search";

import { CustomRangePopover } from "./CustomRangePopover";

describe("CustomRangePopover", () => {
  it("validates inverted minGB > maxGB and applies valid custom size and seeder ranges", async () => {
    const user = userEvent.setup();
    let latest: StructuredFacetFilters = {
      ...DEFAULT_FACET_FILTERS,
      sizePreset: "2to10",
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

    render(
      <CustomRangePopover facets={latest} onFacetsChange={onFacetsChange} />
    );

    await user.click(screen.getByRole("button", { name: /custom range/i }));

    const minGb = await screen.findByLabelText(/min size \(gb\)/i);
    const maxGb = screen.getByLabelText(/max size \(gb\)/i);
    const minSeeds = screen.getByLabelText(/min seeders/i);

    await user.type(minGb, "20");
    await user.type(maxGb, "5");
    expect(screen.getByRole("alert")).toHaveTextContent(
      /min size cannot exceed max size/i
    );
    expect(screen.getByRole("button", { name: /^apply$/i })).toBeDisabled();

    await user.clear(maxGb);
    await user.type(maxGb, "40");
    await user.type(minSeeds, "12");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^apply$/i }));
    expect(latest.minGB).toBe(20);
    expect(latest.maxGB).toBe(40);
    expect(latest.minSeeders).toBe(12);
    expect(latest.sizePreset).toBeNull();
  });
});
