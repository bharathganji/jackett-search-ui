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
  promoteMatchingMirror,
  type MirrorFilterCriteria,
} from "./mirrorGrouping";
export {
  getParsedRelease,
  isTvResult,
  isVideoLikeResult,
  type ParsedReleaseInfo,
} from "./releaseParser";
export { registerRelevanceClone } from "./resultAliasRegistry";
export { parseFilterQuery, type ParsedFilterQuery } from "./searchScoring";
export {
  advancedFuzzySearch,
  getFuseBuildCount,
  resetFuseCache,
  type FuzzySearchOptions,
} from "./fuzzySearch";
export {
  countActiveFacetFilters,
  getEffectiveResultYear,
  getResultFacetMetadata,
  hasActiveFacetFilters,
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
