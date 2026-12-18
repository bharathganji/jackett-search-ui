import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/types/search";

import { StructuredSearchControls } from "./StructuredSearchControls";

describe("StructuredSearchControls", () => {
  it("renders compact shared Input controls for Movie mode without translucent placeholders", () => {
    render(
      <StructuredSearchControls
        value={{ ...DEFAULT_STRUCTURED_SEARCH_PARAMS, searchType: "movie" }}
        onChange={vi.fn()}
      />
    );

    for (const label of ["IMDb ID", "TMDb ID", "Year"]) {
      const input = screen.getByLabelText(label);
      expect(input.className).toContain("h-8");
      expect(input.className).toContain("placeholder:text-muted-foreground");
      expect(input.className).toContain("placeholder:opacity-100");
      expect(input.className).not.toContain(
        "placeholder:text-muted-foreground/70"
      );
    }
  });

  it("renders compact shared Input controls for TV mode without translucent placeholders", () => {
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
      const input = screen.getByLabelText(label);
      expect(input.className).toContain("h-8");
      expect(input.className).toContain("placeholder:text-muted-foreground");
      expect(input.className).toContain("placeholder:opacity-100");
      expect(input.className).not.toContain(
        "placeholder:text-muted-foreground/70"
      );
    }
  });
});
