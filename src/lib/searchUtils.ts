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
} from "./mirrorGrouping";
export { getParsedRelease } from "./releaseParser";
export {
  advancedFuzzySearch,
  getFuseBuildCount,
  resetFuseCache,
} from "./fuzzySearch";
export {
  getResultFacetMetadata,
  matchesStructuredFacets,
  parseSizeBytes,
} from "./facetMatching";
export {
  compareSearchResults,
  convertSizeToGB,
  formatRelativeAge,
  tokenizeHighlight,
} from "./searchDisplay";
