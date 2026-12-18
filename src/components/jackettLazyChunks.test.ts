import { describe, expect, it } from "vitest";

import {
  IndexerChips,
  InfoDisplay,
  ResultsTable,
  SearchSuggestions,
  ZeroResultsState,
  preloadResultsChunks,
} from "./jackettLazyChunks";

describe("jackettLazyChunks", () => {
  it("exports React lazy components for all split chunks", () => {
    for (const component of [
      InfoDisplay,
      SearchSuggestions,
      IndexerChips,
      ResultsTable,
      ZeroResultsState,
    ]) {
      expect(component).toBeDefined();
      expect(typeof component).toBe("object");
    }
  });

  it("preloadResultsChunks triggers chunk preloading without throwing", () => {
    expect(() => preloadResultsChunks()).not.toThrow();
  });
});
