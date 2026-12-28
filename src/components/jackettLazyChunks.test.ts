import { afterEach, describe, expect, it } from "vitest";

import {
  IndexerChips,
  InfoDisplay,
  ResultsTable,
  SearchSuggestions,
  ZeroResultsState,
  preloadResultsChunks,
} from "./jackettLazyChunks";

const originalInnerWidth = window.innerWidth;

function setViewportWidth(width: number) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });
}

afterEach(() => {
  setViewportWidth(originalInnerWidth);
});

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

  it("preloadResultsChunks triggers desktop chunk preloading without mobile chunks at desktop widths", async () => {
    setViewportWidth(1024);
    const results = await preloadResultsChunks();
    expect(results).toHaveLength(3);
    expect(results.every((result) => result.status === "fulfilled")).toBe(true);
  }, 15_000);

  it("preloadResultsChunks also preloads mobile results chunks when viewport is below 640px", async () => {
    setViewportWidth(390);
    const results = await preloadResultsChunks();
    expect(results).toHaveLength(5);
    expect(results.every((result) => result.status === "fulfilled")).toBe(true);
  }, 15_000);
});
