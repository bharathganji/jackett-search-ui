import { normalizeImdbId } from "@/lib/structuredSearch";

import type { JackettSearchResult } from "../types/search";

function parseFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

function parseCategoryIds(value: unknown): number[] | null {
  if (Array.isArray(value)) {
    const nums = value
      .map((item) => parseFiniteNumber(item))
      .filter((n): n is number => n !== null && Number.isInteger(n));
    return nums.length > 0 ? nums : null;
  }
  const single = parseFiniteNumber(value);
  if (single !== null && Number.isInteger(single)) {
    return [single];
  }
  return null;
}

function isValidHttpUrl(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isValidMagnetUri(value: unknown): value is string {
  return typeof value === "string" && value.trim().startsWith("magnet:");
}

function parseYearField(record: Record<string, unknown>): number | null {
  const rawYear =
    record.Year !== undefined && record.Year !== null
      ? record.Year
      : record.year;
  if (typeof rawYear === "number" && Number.isFinite(rawYear)) {
    return rawYear;
  }
  if (typeof rawYear === "string" && rawYear.trim() !== "") {
    const parsedYear = Number(rawYear.trim());
    if (Number.isFinite(parsedYear)) {
      return parsedYear;
    }
  }
  return null;
}

function parsePositiveInt(value: unknown): number | null {
  const parsed = parseFiniteNumber(value);
  return parsed !== null && Number.isInteger(parsed) && parsed > 0
    ? parsed
    : null;
}

function parseNonNegativeInt(value: unknown): number | null {
  const parsed = parseFiniteNumber(value);
  return parsed !== null && Number.isInteger(parsed) && parsed >= 0
    ? parsed
    : null;
}

function parseUniqueStringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = Array.from(
    new Set(
      value
        .filter(
          (s): s is string => typeof s === "string" && s.trim().length > 0
        )
        .map((s) => s.trim())
    )
  );
  return items.length > 0 ? items : undefined;
}

function parseValidHttpUrlOrNull(value: unknown): string | null {
  return isValidHttpUrl(value) ? value.trim() : null;
}

function applyCoreMetadata(
  normalized: JackettSearchResult,
  record: Record<string, unknown>
): void {
  if (typeof record.Relevance === "number") {
    normalized.Relevance = record.Relevance;
  }
  if (typeof record.PublishDate === "string" && record.PublishDate.trim()) {
    const trimmed = record.PublishDate.trim();
    normalized.PublishDate = Number.isNaN(Date.parse(trimmed)) ? null : trimmed;
  }
  if (record.Category !== undefined && record.Category !== null) {
    normalized.Category = parseCategoryIds(record.Category);
  }
  if (typeof record.CategoryDesc === "string" && record.CategoryDesc.trim()) {
    normalized.CategoryDesc = record.CategoryDesc.trim();
  }
  if (record.Grabs !== undefined && record.Grabs !== null) {
    normalized.Grabs = parseFiniteNumber(record.Grabs);
  }
  if (
    record.DownloadVolumeFactor !== undefined &&
    record.DownloadVolumeFactor !== null
  ) {
    normalized.DownloadVolumeFactor = parseFiniteNumber(
      record.DownloadVolumeFactor
    );
  }
  if (
    record.UploadVolumeFactor !== undefined &&
    record.UploadVolumeFactor !== null
  ) {
    normalized.UploadVolumeFactor = parseFiniteNumber(
      record.UploadVolumeFactor
    );
  }
  if (record.MagnetUri !== undefined && record.MagnetUri !== null) {
    normalized.MagnetUri = isValidMagnetUri(record.MagnetUri)
      ? record.MagnetUri.trim()
      : null;
  }
  if (record.DownloadLink !== undefined && record.DownloadLink !== null) {
    normalized.DownloadLink = parseValidHttpUrlOrNull(record.DownloadLink);
  }
}

function applyExternalIds(
  normalized: JackettSearchResult,
  record: Record<string, unknown>
): void {
  if (record.Imdb !== undefined && record.Imdb !== null) {
    const isStrOrNum =
      typeof record.Imdb === "number" || typeof record.Imdb === "string";
    normalized.Imdb = isStrOrNum ? normalizeImdbId(record.Imdb) || null : null;
  }
  if (record.TMDb !== undefined && record.TMDb !== null) {
    normalized.TMDb = parsePositiveInt(record.TMDb);
  }
  if (record.TVDBId !== undefined && record.TVDBId !== null) {
    normalized.TVDBId = parsePositiveInt(record.TVDBId);
  }
  if (record.Poster !== undefined && record.Poster !== null) {
    normalized.Poster = parseValidHttpUrlOrNull(record.Poster);
  }
}

function applyLimitMetadata(
  normalized: JackettSearchResult,
  record: Record<string, unknown>
): void {
  if (record.Files !== undefined && record.Files !== null) {
    normalized.Files = parseNonNegativeInt(record.Files);
  }
  if (record.MinimumRatio !== undefined && record.MinimumRatio !== null) {
    const parsed = parseFiniteNumber(record.MinimumRatio);
    normalized.MinimumRatio = parsed !== null && parsed >= 0 ? parsed : null;
  }
  if (record.MinimumSeedTime !== undefined && record.MinimumSeedTime !== null) {
    const parsed = parseFiniteNumber(record.MinimumSeedTime);
    normalized.MinimumSeedTime =
      parsed !== null && parsed >= 0 ? Math.floor(parsed) : null;
  }
}

function applyDescriptiveMetadata(
  normalized: JackettSearchResult,
  record: Record<string, unknown>
): void {
  if (typeof record.TrackerType === "string" && record.TrackerType.trim()) {
    normalized.TrackerType = record.TrackerType.trim();
  }
  if (typeof record.Description === "string" && record.Description.trim()) {
    normalized.Description = record.Description.trim();
  }
  const genres = parseUniqueStringList(record.Genres);
  if (genres) {
    normalized.Genres = genres;
  }
  const tags = parseUniqueStringList(record.Tags);
  if (tags) {
    normalized.Tags = tags;
  }
  if (record.Comments !== undefined && record.Comments !== null) {
    normalized.Comments = parseValidHttpUrlOrNull(record.Comments);
  }
}

/**
 * Normalizes a raw search result from the backend so both `Year` (PascalCase)
 * and `year` (lowercase) are accepted and coerced to `number | null`, and
 * additive metadata fields are safely parsed and validated.
 */
export function normalizeSearchResult(
  raw: unknown
): JackettSearchResult | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }

  const record = raw as Record<string, unknown>;
  if (typeof record.Title !== "string" || !record.Title.trim()) {
    return null;
  }

  const rawLeechers =
    record.Leechers !== null && record.Leechers !== undefined
      ? record.Leechers
      : record.Peers;

  const normalized: JackettSearchResult = {
    Title: record.Title,
    Link: typeof record.Link === "string" ? record.Link : "",
    InfoHash: typeof record.InfoHash === "string" ? record.InfoHash : null,
    Seeders:
      typeof record.Seeders === "number"
        ? record.Seeders
        : Number(record.Seeders) || 0,
    Leechers: parseFiniteNumber(rawLeechers),
    Size:
      typeof record.Size === "number" || typeof record.Size === "string"
        ? record.Size
        : 0,
    IndexerId: typeof record.IndexerId === "string" ? record.IndexerId : "",
    Year: parseYearField(record),
    Details: typeof record.Details === "string" ? record.Details : "",
  };

  applyCoreMetadata(normalized, record);
  applyExternalIds(normalized, record);
  applyLimitMetadata(normalized, record);
  applyDescriptiveMetadata(normalized, record);

  return normalized;
}

/**
 * Validates basic structure of a search result
 */
export function isValidSearchResult(result: JackettSearchResult): boolean {
  return !!(
    result &&
    result.Title &&
    typeof result.Title === "string" &&
    result.Title.trim()
  );
}

/**
 * Function to filter valid search results
 */
export function filterValidSearchResults(
  results: JackettSearchResult[]
): JackettSearchResult[] {
  return results.filter(isValidSearchResult);
}

/**
 * Stable cross-indexer deduplication / bookmark key for a torrent result.
 */
export function getResultKey(result: JackettSearchResult): string {
  const hash = result.InfoHash?.trim();
  if (hash) return hash.toLowerCase();
  const magnet = result.MagnetUri?.trim();
  if (magnet) return magnet;
  const link = result.Link?.trim();
  if (link) return link;
  return `${result.Title}-${result.IndexerId}`;
}

/**
 * Deterministic per-indexer row identity helper.
 * Always namespaces by IndexerId so duplicate torrents across different indexers
 * never collide in table keys, selection state, or copy feedback.
 */
export function getRowId(result: JackettSearchResult): string {
  const indexer = (result.IndexerId || "unknown").trim().toLowerCase();
  const hash = result.InfoHash?.trim().toLowerCase();
  if (hash) return `${indexer}::hash:${hash}`;
  const magnet = result.MagnetUri?.trim();
  if (magnet) return `${indexer}::magnet:${magnet}`;
  const link = result.Link?.trim();
  if (link) return `${indexer}::link:${link}`;
  return `${indexer}::fallback:${result.Title}-${result.Size}-${result.Seeders}`;
}

/**
 * Returns a validated magnet URI for the result, checking MagnetUri first then Link.
 */
export function getPrimaryMagnetUri(
  result: JackettSearchResult
): string | null {
  if (result.MagnetUri && result.MagnetUri.startsWith("magnet:")) {
    return result.MagnetUri;
  }
  if (result.Link && result.Link.startsWith("magnet:")) {
    return result.Link;
  }
  return null;
}

/**
 * Returns a validated HTTP/HTTPS .torrent download URL, checking DownloadLink first then Link.
 */
export function getPrimaryDownloadLink(
  result: JackettSearchResult
): string | null {
  if (result.DownloadLink && isValidHttpUrl(result.DownloadLink)) {
    return result.DownloadLink;
  }
  if (
    result.Link &&
    !result.Link.startsWith("magnet:") &&
    isValidHttpUrl(result.Link)
  ) {
    return result.Link;
  }
  return null;
}
