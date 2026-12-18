/**
 * Compatibility barrel re-exporting focused search library modules.
 */

export {
  filterValidSearchResults,
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
  getResultKey,
  getRowId,
  isValidSearchResult,
  normalizeSearchResult,
} from "./resultNormalizer";
export {
  createIncrementalMirrorGrouper,
  createMirrorGroupIndex,
  getResultMirrors,
  IncrementalMirrorGrouper,
  matchesMirrorCriteria,
  mergeGroupedResults,
  MirrorGroupIndex,
  normalizeMirrorTrackerType,
  promoteMatchingMirror,
  rankMirrors,
  type MirrorFilterCriteria,
} from "./mirrorGrouping";
export {
  getParsedRelease,
  isTvResult,
  isVideoLikeResult,
  parseReleaseTitle,
  type ParsedReleaseInfo,
} from "./releaseParser";
export {
  registerRelevanceClone,
  resolveCanonicalResult,
} from "./resultAliasRegistry";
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
  matchesPublishAge,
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
