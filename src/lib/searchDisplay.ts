import type { JackettSearchResult } from "../types/search";
import { getResultFacetMetadata } from "./facetMatching";
import { escapeRegExp } from "./searchScoring";

const NATURAL_COLLATOR = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

/**
 * Safe multi-type comparator for sorting search results.
 * Handles numeric fields (Seeders, Leechers, Size, Relevance, Year, Grabs),
 * PublishDate (via cached publishTimestamp), and string fields.
 * Includes deterministic secondary tie-breaking on Seeders and Title.
 */
export function compareSearchResults(
  a: JackettSearchResult,
  b: JackettSearchResult,
  field: keyof JackettSearchResult,
  direction: "asc" | "desc" = "desc"
): number {
  let diff = 0;

  if (
    field === "Seeders" ||
    field === "Leechers" ||
    field === "Size" ||
    field === "Relevance" ||
    field === "Year" ||
    field === "Grabs"
  ) {
    const valA = Number(a[field]) || 0;
    const valB = Number(b[field]) || 0;
    diff = valA - valB;
  } else if (field === "PublishDate") {
    const tsA = getResultFacetMetadata(a).publishTimestamp ?? 0;
    const tsB = getResultFacetMetadata(b).publishTimestamp ?? 0;
    diff = tsA - tsB;
  } else {
    const strA = String(a[field] ?? "");
    const strB = String(b[field] ?? "");
    diff = NATURAL_COLLATOR.compare(strA, strB);
  }

  let result = direction === "asc" ? diff : -diff;

  // Secondary tie-breaker: Seeders descending, then Title ascending
  if (result === 0 && field !== "Seeders") {
    result = (Number(b.Seeders) || 0) - (Number(a.Seeders) || 0);
  }
  if (result === 0 && field !== "Title") {
    result = String(a.Title ?? "").localeCompare(String(b.Title ?? ""));
  }

  return result;
}

/**
 * Utility: Pretty format file size
 */
export const convertSizeToGB = (size: number | string): string => {
  if (!size) return "N/A";
  const bytes = typeof size === "string" ? parseFloat(size) : size;
  if (isNaN(bytes)) return "N/A";

  if (bytes > 1024 * 1024 * 1024) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes > 1024 * 1024) return `${(bytes / 1024 ** 2).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(2)} KB`;
};

/**
 * Formats an ISO PublishDate timestamp into a compact relative age string.
 */
export function formatRelativeAge(
  publishDate: string | null | undefined,
  nowMs: number = Date.now()
): string | null {
  if (!publishDate) return null;
  const parsed = Date.parse(publishDate);
  if (Number.isNaN(parsed)) return null;

  const diffSec = Math.max(0, Math.floor((nowMs - parsed) / 1000));
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `${diffMonths}mo ago`;
  const diffYears = Math.floor(diffDays / 365);
  return `${diffYears}y ago`;
}

export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

/**
 * Splits text into highlighted and non-highlighted segments for safe React <mark> rendering.
 * Escapes all regex special characters and never injects raw HTML.
 */
export function tokenizeHighlight(
  text: string,
  queries: Array<string | undefined | null>
): HighlightSegment[] {
  if (!text) return [];

  const uniqueTerms = Array.from(
    new Set(
      queries
        .filter(
          (q): q is string => typeof q === "string" && q.trim().length > 0
        )
        .flatMap((q) => q.trim().split(/\s+/))
        .map((t) => t.trim())
        .filter((t) => t.length >= 2 && !t.startsWith("-"))
    )
  ).sort((a, b) => b.length - a.length);

  if (uniqueTerms.length === 0) {
    return [{ text, highlighted: false }];
  }

  const pattern = new RegExp(
    `(${uniqueTerms.map(escapeRegExp).join("|")})`,
    "gi"
  );
  const parts = text.split(pattern);
  const lowerTermSet = new Set(uniqueTerms.map((t) => t.toLowerCase()));

  const segments: HighlightSegment[] = [];
  for (const part of parts) {
    if (!part) continue;
    segments.push({
      text: part,
      highlighted: lowerTermSet.has(part.toLowerCase()),
    });
  }
  return segments;
}
