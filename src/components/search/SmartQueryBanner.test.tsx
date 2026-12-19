import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/types/search";

import { SmartQueryBanner } from "./SmartQueryBanner";

describe("SmartQueryBanner", () => {
  it("renders pasted IMDb confirmation with Movie/TV toggle and Undo", () => {
    const onChangeType = vi.fn();
    const onUndo = vi.fn();
    render(
      <SmartQueryBanner
        pastedNotice={{
          parsed: {
            provider: "imdb",
            id: "tt0133093",
            searchType: "movie",
            ambiguousMediaType: true,
            isUrl: true,
            label: "IMDb tt0133093",
          },
          originalText: "https://www.imdb.com/title/tt0133093/",
          activeSearchType: "movie",
        }}
        onChangePastedMediaType={onChangeType}
        onUndoPaste={onUndo}
        onDismissPasteNotice={vi.fn()}
        suggestion={null}
        onAcceptSuggestion={vi.fn()}
        onDismissSuggestion={vi.fn()}
      />
    );

    expect(screen.getByText(/Extracted IMDb tt0133093/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "TV" }));
    expect(onChangeType).toHaveBeenCalledWith("tvsearch");
    fireEvent.click(screen.getByRole("button", { name: /Undo/i }));
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it("renders inline structured suggestion chip and accepts/dismisses", () => {
    const onAccept = vi.fn();
    const onDismiss = vi.fn();
    const suggestion = {
      kind: "tv_episode" as const,
      key: "tv:severance:s2e1",
      summary: 'TV Search: "Severance" · S02E01',
      cleanedQuery: "Severance",
      nextParams: {
        ...DEFAULT_STRUCTURED_SEARCH_PARAMS,
        searchType: "tvsearch" as const,
        season: "2",
        ep: "1",
      },
    };

    render(
      <SmartQueryBanner
        pastedNotice={null}
        onChangePastedMediaType={vi.fn()}
        onUndoPaste={vi.fn()}
        onDismissPasteNotice={vi.fn()}
        suggestion={suggestion}
        onAcceptSuggestion={onAccept}
        onDismissSuggestion={onDismiss}
      />
    );

    fireEvent.click(
      screen.getByRole("button", { name: /TV Search: "Severance"/i })
    );
    expect(onAccept).toHaveBeenCalledWith(suggestion);

    fireEvent.click(
      screen.getByRole("button", { name: "Dismiss query suggestion" })
    );
    expect(onDismiss).toHaveBeenCalledWith("tv:severance:s2e1");
  });
});
