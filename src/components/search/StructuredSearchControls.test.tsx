import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/types/search";

import { StructuredSearchControls } from "./StructuredSearchControls";

describe("StructuredSearchControls", () => {
  it("renders compact shared Input controls for Movie mode", async () => {
    render(
      <StructuredSearchControls
        value={{ ...DEFAULT_STRUCTURED_SEARCH_PARAMS, searchType: "movie" }}
        onChange={vi.fn()}
      />
    );

    for (const label of ["IMDb ID", "TMDb ID", "Year"]) {
      const input = await screen.findByLabelText(label);
      expect(input.className).toContain("ui-input");
      expect(input.className).toContain("ui-input-size-sm");
    }
  });

  it("renders compact shared Input controls for TV mode", async () => {
    render(
      <StructuredSearchControls
        value={{ ...DEFAULT_STRUCTURED_SEARCH_PARAMS, searchType: "tvsearch" }}
        onChange={vi.fn()}
      />
    );

    for (const label of [
      "IMDb ID",
      "TMDb ID",
      "TVDB ID",
      "Season",
      "Episode",
    ]) {
      const input = await screen.findByLabelText(label);
      expect(input.className).toContain("ui-input");
      expect(input.className).toContain("ui-input-size-sm");
    }
  });
});
