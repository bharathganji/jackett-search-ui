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

  it("links invalid structured input errors via aria-describedby and polite status live region", async () => {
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

    const status = screen.getByRole("status");
    expect(status.id).toBe(describedById);
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveAttribute("aria-atomic", "true");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("aligns Movie Year HTML min/max and validation with SEARCH_YEAR_MIN..SEARCH_YEAR_MAX (1870-2100)", async () => {
    const { rerender } = render(
      <StructuredSearchControls
        value={{
          ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
          searchType: "movie",
          year: "1880",
        }}
        onChange={vi.fn()}
      />
    );

    const yearInput = (await screen.findByLabelText(
      "Year"
    )) as HTMLInputElement;
    expect(yearInput).toHaveAttribute("min", "1870");
    expect(yearInput).toHaveAttribute("max", "2100");
    expect(yearInput.checkValidity()).toBe(true);
    expect(yearInput).toHaveAttribute("aria-invalid", "false");

    rerender(
      <StructuredSearchControls
        value={{
          ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
          searchType: "movie",
          year: "1860",
        }}
        onChange={vi.fn()}
      />
    );

    expect(yearInput).toHaveAttribute("aria-invalid", "true");
    const errId = yearInput.getAttribute("aria-describedby");
    expect(errId).toBeTruthy();
    expect(document.getElementById(errId!)).toHaveTextContent("1870–2100");
  });
});
