import type { JackettSearchResult, TrackerTypeFilter } from "@/types/search";

import { getParsedRelease } from "./releaseParser";
import {
  getPrimaryDownloadLink,
  getPrimaryMagnetUri,
} from "./resultNormalizer";

function parseSizeBytesSafe(size: number | string): number {
  if (typeof size === "number") {
    return Number.isFinite(size) && size >= 0 ? size : 0;
  }
  const parsed = parseFloat(size);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function getEffectiveYearSafe(result: JackettSearchResult): number | null {
  if (typeof result.Year === "number" && Number.isFinite(result.Year)) {
    return result.Year;
  }
  const match = result.Title.match(/\b((?:19|20)\d{2})\b/);
  if (match?.[1]) {
    const parsed = Number(match[1]);
    if (parsed >= 1900 && parsed <= 2099) {
      return parsed;
    }
  }
  return null;
}

/**
 * Returns all mirrors for a search result (always at least `[result]`).
 */
export function getResultMirrors(
  result: JackettSearchResult
): JackettSearchResult[] {
  if (Array.isArray(result.mirrors) && result.mirrors.length > 0) {
    return result.mirrors;
  }
  return [result];
}

/**
 * Strips the nested `mirrors` property from a result to produce a clean leaf offer.
 */
function toLeafMirror(result: JackettSearchResult): JackettSearchResult {
  if (!result.mirrors) return result;
  const { mirrors: _unused, ...leaf } = result;
  void _unused;
  return leaf;
}

export function normalizeMirrorTrackerType(
  raw: string | null | undefined
): TrackerTypeFilter | null {
  const normalized = raw?.trim().toLowerCase();
  if (normalized === "public") return "public";
  if (normalized === "private" || normalized === "semi-private") {
    return "private";
  }
  return null;
}

function compareMirrors(
  a: JackettSearchResult,
  b: JackettSearchResult
): number {
  const aliveA = (Number(a.Seeders) || 0) > 0 ? 1 : 0;
  const aliveB = (Number(b.Seeders) || 0) > 0 ? 1 : 0;
  if (aliveA !== aliveB) return aliveB - aliveA;

  const flA = a.DownloadVolumeFactor === 0 ? 1 : 0;
  const flB = b.DownloadVolumeFactor === 0 ? 1 : 0;
  if (flA !== flB) return flB - flA;

  const seedDiff = (Number(b.Seeders) || 0) - (Number(a.Seeders) || 0);
  if (seedDiff !== 0) return seedDiff;

  const dlA = a.DownloadVolumeFactor ?? 1;
  const dlB = b.DownloadVolumeFactor ?? 1;
  if (dlA !== dlB) return dlA - dlB;

  const ulA = a.UploadVolumeFactor ?? 1;
  const ulB = b.UploadVolumeFactor ?? 1;
  if (ulA !== ulB) return ulB - ulA;

  return a.IndexerId.localeCompare(b.IndexerId);
}

/**
 * Ranks tracker offers: Freeleech first (`DownloadVolumeFactor === 0`),
 * then highest `Seeders`, then lower `DownloadVolumeFactor`, then higher `UploadVolumeFactor`.
 */
export function rankMirrors(
  mirrors: JackettSearchResult[]
): JackettSearchResult[] {
  return [...mirrors].sort(compareMirrors);
}

function buildGroupedResult(
  mirrors: JackettSearchResult[]
): JackettSearchResult {
  const ranked = rankMirrors(mirrors.map(toLeafMirror));
  const primary = ranked[0]!;
  if (ranked.length <= 1) {
    return primary;
  }
  return {
    ...primary,
    mirrors: ranked,
  };
}

function normalizeTitleForFallback(title: string): string {
  return title
    .toLowerCase()
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/[._\-:/\\()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

interface HashlessSignature {
  normalizedTitle: string;
  year: number | null;
  resolution: string | null;
  videoCodec: string | null;
  source: string | null;
  hdr: string;
  seasonEpisode: string | null;
  sizeBytes: number;
}

function getHashlessSignature(result: JackettSearchResult): HashlessSignature {
  const parsed = getParsedRelease(result);
  return {
    normalizedTitle: normalizeTitleForFallback(result.Title),
    year: getEffectiveYearSafe(result),
    resolution: parsed.resolution,
    videoCodec: parsed.videoCodec,
    source: parsed.source,
    hdr: parsed.hdr.join(","),
    seasonEpisode: parsed.seasonEpisode,
    sizeBytes: parseSizeBytesSafe(result.Size),
  };
}

function isWithinOnePercent(sizeA: number, sizeB: number): boolean {
  if (sizeA <= 0 || sizeB <= 0) return false;
  const maxSize = Math.max(sizeA, sizeB);
  return Math.abs(sizeA - sizeB) <= maxSize * 0.01;
}

function hashlessSignaturesMatch(
  a: HashlessSignature,
  b: HashlessSignature
): boolean {
  if (!a.normalizedTitle || a.normalizedTitle !== b.normalizedTitle) {
    return false;
  }
  if (a.year !== b.year) return false;
  // Conservative: never merge distinct encodings/resolutions/sources/HDR/episodes
  if (a.resolution !== b.resolution) return false;
  if (a.videoCodec !== b.videoCodec) return false;
  if (a.source !== b.source) return false;
  if (a.hdr !== b.hdr) return false;
  if (a.seasonEpisode !== b.seasonEpisode) return false;
  return isWithinOnePercent(a.sizeBytes, b.sizeBytes);
}

function getMirrorIdentity(result: JackettSearchResult): string {
  const indexer = (result.IndexerId || "").trim().toLowerCase();
  const hash = result.InfoHash?.trim().toLowerCase() ?? "";
  const magnet = getPrimaryMagnetUri(result) ?? "";
  const download = getPrimaryDownloadLink(result) ?? "";
  const details = (result.Details || "").trim();
  return `${indexer}|${hash}|${magnet}|${download}|${details}`;
}

function getHashlessBucketKey(sig: HashlessSignature): string {
  return `${sig.normalizedTitle}|${sig.year ?? ""}|${sig.resolution ?? ""}|${sig.videoCodec ?? ""}|${sig.source ?? ""}`;
}

/**
 * Persistent dual-indexed mirror store that maintains `hashToGroupIdx`, `signatureByKey`,
 * per-group mirror lists, per-group mirror identity sets, group InfoHash ownership,
 * and cached grouped output across streaming batches in O(B) per batch.
 * Preserves exact object references for all untouched groups and never mutates
 * objects already committed to React state.
 */
export class MirrorGroupIndex {
  private groups: JackettSearchResult[][] = [];
  private groupIdentitySets: Set<string>[] = [];
  private groupInfoHashes: Array<string | null> = [];
  private hashToGroupIdx = new Map<string, number>();
  private signatureByKey = new Map<
    string,
    Array<{ groupIdx: number; sig: HashlessSignature }>
  >();
  private groupedOutput: JackettSearchResult[] = [];

  constructor(seed?: JackettSearchResult[]) {
    if (seed && seed.length > 0) {
      this.reset(seed);
    }
  }

  private registerGroup(
    groupIdx: number,
    sample: JackettSearchResult,
    groupHash: string | null,
    precomputedSig?: HashlessSignature
  ): void {
    if (groupHash) {
      this.hashToGroupIdx.set(groupHash, groupIdx);
    }

    const sig = precomputedSig ?? getHashlessSignature(sample);
    const bucketKey = getHashlessBucketKey(sig);
    const bucket = this.signatureByKey.get(bucketKey);
    if (bucket) {
      bucket.push({ groupIdx, sig });
    } else {
      this.signatureByKey.set(bucketKey, [{ groupIdx, sig }]);
    }
  }

  /**
   * Resets internal state, optionally seeding from an existing grouped results array.
   */
  reset(seed?: JackettSearchResult[]): void {
    this.groups = [];
    this.groupIdentitySets = [];
    this.groupInfoHashes = [];
    this.hashToGroupIdx.clear();
    this.signatureByKey.clear();
    this.groupedOutput = [];

    if (!seed || seed.length === 0) {
      return;
    }

    this.groupedOutput = seed.slice();
    for (let i = 0; i < seed.length; i++) {
      const item = seed[i];
      if (!item) continue;
      const leaves = getResultMirrors(item).map(toLeafMirror);
      const idSet = new Set<string>();
      let groupHash: string | null = null;
      for (let j = 0; j < leaves.length; j++) {
        const leaf = leaves[j];
        if (!leaf) continue;
        idSet.add(getMirrorIdentity(leaf));
        if (groupHash === null) {
          const normalizedHash = leaf.InfoHash?.trim().toLowerCase() || null;
          if (normalizedHash) {
            groupHash = normalizedHash;
          }
        }
      }
      const groupIdx = this.groups.length;
      this.groups.push(leaves);
      this.groupIdentitySets.push(idSet);
      this.groupInfoHashes.push(groupHash);
      const first = leaves[0];
      if (first) {
        this.registerGroup(groupIdx, first, groupHash);
      }
    }
  }

  /**
   * Processes only the incoming batch in O(B) time and returns an immutable snapshot
   * array where untouched groups retain exact object references (`prev[i] === next[i]`).
   */
  addBatch(incoming: JackettSearchResult[]): JackettSearchResult[] {
    if (incoming.length === 0) {
      return this.groupedOutput;
    }

    const dirtyGroupIndices = new Set<number>();

    for (let i = 0; i < incoming.length; i++) {
      const rawItem = incoming[i];
      if (!rawItem) continue;
      const leaf = toLeafMirror(rawItem);
      const hash = leaf.InfoHash?.trim().toLowerCase() || null;
      let matchedGroupIdx: number | undefined;
      let computedSig: HashlessSignature | undefined;

      // 1. Primary lookup: exact normalized InfoHash match
      if (hash) {
        matchedGroupIdx = this.hashToGroupIdx.get(hash);
      }

      // 2. Fallback lookup: conservative signature match across all registered groups
      if (matchedGroupIdx === undefined) {
        computedSig = getHashlessSignature(leaf);
        const bucketKey = getHashlessBucketKey(computedSig);
        const candidates = this.signatureByKey.get(bucketKey);
        if (candidates) {
          for (let j = 0; j < candidates.length; j++) {
            const candidate = candidates[j];
            if (
              !candidate ||
              !hashlessSignaturesMatch(candidate.sig, computedSig)
            ) {
              continue;
            }
            const existingHash =
              this.groupInfoHashes[candidate.groupIdx] ?? null;
            // Never merge two items with different non-empty InfoHash values
            if (hash && existingHash && existingHash !== hash) {
              continue;
            }
            matchedGroupIdx = candidate.groupIdx;
            // Promote a hashless group into hashToGroupIdx when a hashed item merges in
            if (hash && !existingHash) {
              this.groupInfoHashes[matchedGroupIdx] = hash;
              this.hashToGroupIdx.set(hash, matchedGroupIdx);
            }
            break;
          }
        }
      }

      if (matchedGroupIdx !== undefined) {
        const idSet = this.groupIdentitySets[matchedGroupIdx]!;
        const leafId = getMirrorIdentity(leaf);
        if (!idSet.has(leafId)) {
          idSet.add(leafId);
          this.groups[matchedGroupIdx]!.push(leaf);
          dirtyGroupIndices.add(matchedGroupIdx);
        }
      } else {
        const newIdx = this.groups.length;
        const leafId = getMirrorIdentity(leaf);
        this.groups.push([leaf]);
        this.groupIdentitySets.push(new Set([leafId]));
        this.groupInfoHashes.push(hash);
        this.registerGroup(newIdx, leaf, hash, computedSig);
        dirtyGroupIndices.add(newIdx);
      }
    }

    if (dirtyGroupIndices.size === 0) {
      return this.groupedOutput;
    }

    const nextOutput = this.groupedOutput.slice();
    for (const groupIdx of dirtyGroupIndices) {
      nextOutput[groupIdx] = buildGroupedResult(this.groups[groupIdx]!);
    }
    this.groupedOutput = nextOutput;
    return nextOutput;
  }

  /**
   * Returns the current grouped results snapshot without re-grouping.
   */
  getSnapshot(): JackettSearchResult[] {
    return this.groupedOutput;
  }
}

export const IncrementalMirrorGrouper = MirrorGroupIndex;
export type IncrementalMirrorGrouper = MirrorGroupIndex;

export function createMirrorGroupIndex(
  seed?: JackettSearchResult[]
): MirrorGroupIndex {
  return new MirrorGroupIndex(seed);
}

export function createIncrementalMirrorGrouper(
  seed?: JackettSearchResult[]
): MirrorGroupIndex {
  return new MirrorGroupIndex(seed);
}

/**
 * Merges incoming streamed search results into existing grouped results.
 * Groups by lowercase InfoHash first, with conservative hashless fallback
 * (normalized title, year, identical resolution/codec/source/HDR/episode, and size within 1%).
 */
export function mergeGroupedResults(
  existing: JackettSearchResult[],
  incoming: JackettSearchResult[]
): JackettSearchResult[] {
  if (incoming.length === 0) return existing;
  const grouper = new MirrorGroupIndex(existing);
  return grouper.addBatch(incoming);
}

export interface MirrorFilterCriteria {
  selectedIndexerFilters?:
    readonly string[] | ReadonlySet<string> | null | undefined;
  freeleechOnly?: boolean | undefined;
  hideDead?: boolean | undefined;
  minSeeders?: number | null | undefined;
  trackerType?: TrackerTypeFilter | null | undefined;
}

function toIndexerSet(
  selectedIndexerFilters?:
    readonly string[] | ReadonlySet<string> | null | undefined
): ReadonlySet<string> | null {
  if (!selectedIndexerFilters) return null;
  if (selectedIndexerFilters instanceof Set) {
    return selectedIndexerFilters.size > 0 ? selectedIndexerFilters : null;
  }
  const arr = selectedIndexerFilters as readonly string[];
  return arr.length > 0 ? new Set(arr) : null;
}

/**
 * Conjunctively evaluates all active mirror-level criteria against a single mirror.
 */
export function matchesMirrorCriteria(
  mirror: JackettSearchResult,
  criteria: MirrorFilterCriteria
): boolean {
  const indexerSet = toIndexerSet(criteria.selectedIndexerFilters);
  if (indexerSet && !indexerSet.has(mirror.IndexerId)) {
    return false;
  }
  if (criteria.freeleechOnly && mirror.DownloadVolumeFactor !== 0) {
    return false;
  }
  const seeders = Number(mirror.Seeders) || 0;
  if (criteria.hideDead && seeders <= 0) {
    return false;
  }
  if (
    criteria.minSeeders !== null &&
    criteria.minSeeders !== undefined &&
    seeders < criteria.minSeeders
  ) {
    return false;
  }
  if (
    criteria.trackerType !== null &&
    criteria.trackerType !== undefined &&
    normalizeMirrorTrackerType(mirror.TrackerType) !== criteria.trackerType
  ) {
    return false;
  }
  return true;
}

/**
 * Evaluates active mirror-level filters against all mirrors of a grouped release.
 * Returns null if no single mirror matches all active criteria; otherwise returns a
 * result with the best matching mirror promoted while preserving the full `mirrors` array.
 */
export function promoteMatchingMirror(
  result: JackettSearchResult,
  selectedIndexerFilters: readonly string[] | ReadonlySet<string>,
  freeleechOnly: boolean,
  extra?: Omit<MirrorFilterCriteria, "selectedIndexerFilters" | "freeleechOnly">
): JackettSearchResult | null {
  const indexerSet = toIndexerSet(selectedIndexerFilters);
  const hideDead = Boolean(extra?.hideDead);
  const minSeeders = extra?.minSeeders ?? null;
  const trackerType = extra?.trackerType ?? null;

  if (
    !indexerSet &&
    !freeleechOnly &&
    !hideDead &&
    minSeeders === null &&
    trackerType === null
  ) {
    return result;
  }

  const criteria: MirrorFilterCriteria = {
    selectedIndexerFilters: indexerSet,
    freeleechOnly,
    hideDead,
    minSeeders,
    trackerType,
  };

  const allMirrors = getResultMirrors(result);
  let bestMatch: JackettSearchResult | null = null;

  for (let i = 0; i < allMirrors.length; i++) {
    const mirror = allMirrors[i];
    if (!mirror || !matchesMirrorCriteria(mirror, criteria)) continue;
    if (bestMatch === null || compareMirrors(mirror, bestMatch) < 0) {
      bestMatch = mirror;
    }
  }

  if (!bestMatch) {
    return null;
  }

  if (allMirrors.length <= 1) {
    return bestMatch;
  }

  // If the current primary already IS the best matching mirror, preserve object reference
  if (
    result.IndexerId === bestMatch.IndexerId &&
    result.Link === bestMatch.Link &&
    result.Seeders === bestMatch.Seeders &&
    result.DownloadVolumeFactor === bestMatch.DownloadVolumeFactor &&
    result.TrackerType === bestMatch.TrackerType
  ) {
    return result;
  }

  return {
    ...bestMatch,
    mirrors: allMirrors,
  };
}
