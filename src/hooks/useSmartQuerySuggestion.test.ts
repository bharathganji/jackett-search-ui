import type { ClipboardEvent } from "react";

import { act, renderHook } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { DEFAULT_STRUCTURED_SEARCH_PARAMS } from "@/lib/structuredSearch";

import {
  loadSmartQueryParser,
  useSmartQuerySuggestion,
} from "./useSmartQuerySuggestion";

describe("useSmartQuerySuggestion", () => {
  beforeAll(async () => {
    await loadSmartQueryParser();
  });
  it("extracts pasted IMDb URL into structured params and supports media toggle and undo", () => {
    const setQuery = vi.fn();
    const onStructuredParamsChange = vi.fn();

    const { result } = renderHook(() =>
      useSmartQuerySuggestion({
        query: "",
        structuredParams: DEFAULT_STRUCTURED_SEARCH_PARAMS,
        setQuery,
        onStructuredParamsChange,
      })
    );

    const preventDefault = vi.fn();
    const pasteEvent = {
      clipboardData: {
        getData: () => "https://www.imdb.com/title/tt15239678/",
      },
      preventDefault,
    } as unknown as ClipboardEvent<HTMLInputElement>;

    act(() => {
      result.current.handlePaste(pasteEvent);
    });

    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(onStructuredParamsChange).toHaveBeenCalledWith(
      expect.objectContaining({ searchType: "movie", imdbId: "tt15239678" })
    );
    expect(result.current.pastedNotice?.parsed.id).toBe("tt15239678");
    expect(result.current.pastedNotice?.activeSearchType).toBe("movie");

    act(() => {
      result.current.handleChangePastedMediaType("tvsearch");
    });
    expect(onStructuredParamsChange).toHaveBeenCalledWith(
      expect.objectContaining({ searchType: "tvsearch", imdbId: "tt15239678" })
    );

    act(() => {
      result.current.handleUndoPaste();
    });
    expect(setQuery).toHaveBeenCalledWith(
      "https://www.imdb.com/title/tt15239678/"
    );
    expect(result.current.pastedNotice).toBeNull();
  });

  it("proposes non-destructive suggestion for S02E05 queries and applies on accept", () => {
    const setQuery = vi.fn();
    const onStructuredParamsChange = vi.fn();

    const { result } = renderHook(() =>
      useSmartQuerySuggestion({
        query: "Severance S02E05",
        structuredParams: DEFAULT_STRUCTURED_SEARCH_PARAMS,
        setQuery,
        onStructuredParamsChange,
      })
    );

    expect(result.current.suggestion).not.toBeNull();

    act(() => {
      if (result.current.suggestion) {
        result.current.handleAcceptSuggestion(result.current.suggestion);
      }
    });
    expect(setQuery).toHaveBeenCalledWith("Severance");
    expect(onStructuredParamsChange).toHaveBeenCalledWith(
      expect.objectContaining({
        searchType: "tvsearch",
        season: "2",
        ep: "5",
      })
    );
  });
});
