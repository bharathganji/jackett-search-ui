import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/types/search";

import { StructuredSearchControls } from "./StructuredSearchControls";

describe("StructuredSearchControls", () => {
  it("uses Media type group label, switches modes, and restores focus to All on reset", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    const { rerender } = render(
      <StructuredSearchControls
        value={DEFAULT_STRUCTURED_SEARCH_PARAMS}
        onChange={onChange}
      />
    );

    expect(
      screen.getByRole("group", { name: /^Media type$/i })
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Movie$/i }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ searchType: "movie" })
    );

    rerender(
      <StructuredSearchControls
        value={{
          ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
          searchType: "movie",
          imdbId: "tt0133093",
        }}
        onChange={onChange}
      />
    );

    expect(screen.getByLabelText(/IMDb ID/i)).toHaveValue("tt0133093");

    const resetBtn = screen.getByRole("button", {
      name: /Reset structured fields/i,
    });
    await user.click(resetBtn);
    expect(onChange).toHaveBeenLastCalledWith(DEFAULT_STRUCTURED_SEARCH_PARAMS);

    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: /^All$/i })
      );
    });
  });
});
