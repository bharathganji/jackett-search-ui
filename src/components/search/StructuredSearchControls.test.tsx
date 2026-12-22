import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";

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

  it("links invalid structured input errors via aria-describedby and role=alert", async () => {
    render(
      <StructuredSearchControls
        value={{
          ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
          searchType: "movie",
          imdbId: "invalid",
        }}
        onChange={vi.fn()}
      />
    );

    const imdbInput = await screen.findByLabelText("IMDb ID");
    expect(imdbInput).toHaveAttribute("aria-invalid", "true");
    const describedById = imdbInput.getAttribute("aria-describedby");
    expect(describedById).toBeTruthy();

    const alert = screen.getByRole("alert");
    expect(alert.id).toBe(describedById);
  });
});
