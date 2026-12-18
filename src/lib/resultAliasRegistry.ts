import type { JackettSearchResult } from "../types/search";

/**
 * Maps relevance-only shallow clones back to their canonical source JackettSearchResult
 * so WeakMap caches (parsedReleaseCache, facetMetadataCache, normalizedFieldsCache)
 * reuse warmed entries without re-parsing titles or dates.
 *
 * Only clones whose sole difference from `source` is `Relevance` may be registered here.
 */
const canonicalSourceRegistry = new WeakMap<
  JackettSearchResult,
  JackettSearchResult
>();

export function resolveCanonicalResult(
  result: JackettSearchResult
): JackettSearchResult {
  return canonicalSourceRegistry.get(result) ?? result;
}

export function registerRelevanceClone(
  clone: JackettSearchResult,
  source: JackettSearchResult
): JackettSearchResult {
  if (clone !== source) {
    const root = resolveCanonicalResult(source);
    canonicalSourceRegistry.set(clone, root);
  }
  return clone;
}
