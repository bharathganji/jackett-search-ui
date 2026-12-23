/**
 * Compatibility barrel re-exporting focused search library modules.
 */

export {
  filterValidSearchResults,
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getResultKey,
  getRowId,
  normalizeSearchResult,
} from "./resultNormalizer";
export {
  createIncrementalMirrorGrouper,
  getResultMirrors,
  type MirrorFilterCriteria,
} from "./mirrorGrouping";
export { getParsedRelease, type ParsedReleaseInfo } from "./releaseParser";
export type { ParsedFilterQuery } from "./searchScoring";
export {
  advancedFuzzySearch,
  getFuseBuildCount,
  resetFuseCache,
  type FuzzySearchOptions,
} from "./fuzzySearch";
export {
  getResultFacetMetadata,
  matchesStructuredFacets,
  parseSizeBytes,
  type CachedFacetMetadata,
} from "./facetMatching";
export {
  compareSearchResults,
  convertSizeToGB,
  formatRelativeAge,
  tokenizeHighlight,
  type HighlightSegment,
} from "./searchDisplay";
