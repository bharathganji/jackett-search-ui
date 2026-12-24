import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";

import { SmartQueryController } from "./SmartQueryController";

describe("SmartQueryController", () => {
  it("processes a pending media URL paste and renders SmartQueryBanner", async () => {
    const setQuery = vi.fn();
    const onStructuredParamsChange = vi.fn();
    const onConsumePendingPaste = vi.fn();

    render(
      <SmartQueryController
        query=""
        setQuery={setQuery}
        structuredParams={DEFAULT_STRUCTURED_SEARCH_PARAMS}
        onStructuredParamsChange={onStructuredParamsChange}
        pendingPaste={{
          text: "https://www.imdb.com/title/tt0133093/",
          seq: 1,
        }}
        onConsumePendingPaste={onConsumePendingPaste}
        onRestoreFocus={vi.fn()}
      />
    );

    await waitFor(() => {
      expect(onStructuredParamsChange).toHaveBeenCalledWith(
        expect.objectContaining({ imdbId: "tt0133093" })
      );
    });
    expect(onConsumePendingPaste).toHaveBeenCalledTimes(1);
    expect(
      screen.getByRole("region", { name: /extracted media identifier/i })
    ).toHaveTextContent(/tt0133093/i);
  });
});
