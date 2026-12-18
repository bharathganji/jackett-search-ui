import { lazy } from "react";

export const InfoDisplay = lazy(() =>
  import("./InfoDisplay").then((m) => ({ default: m.InfoDisplay }))
);

export const SearchSuggestions = lazy(() =>
  import("./SearchSuggestions").then((m) => ({
    default: m.SearchSuggestions,
  }))
);

const loadIndexerChips = () =>
  import("./IndexerChips").then((m) => ({ default: m.IndexerChips }));
const loadResultsTable = () =>
  import("./ResultsTable").then((m) => ({ default: m.ResultsTable }));
const loadZeroResultsState = () =>
  import("./ZeroResultsState").then((m) => ({
    default: m.ZeroResultsState,
  }));

export const IndexerChips = lazy(loadIndexerChips);
export const ResultsTable = lazy(loadResultsTable);
export const ZeroResultsState = lazy(loadZeroResultsState);

export function preloadResultsChunks() {
  void loadIndexerChips();
  void loadResultsTable();
}
