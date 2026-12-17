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

  const rawYear =
    record.Year !== undefined && record.Year !== null
      ? record.Year
      : record.year;
  let normalizedYear: number | null = null;
  if (typeof rawYear === "number" && Number.isFinite(rawYear)) {
    normalizedYear = rawYear;
  } else if (typeof rawYear === "string" && rawYear.trim() !== "") {
    const parsedYear = Number(rawYear.trim());
    if (Number.isFinite(parsedYear)) {
      normalizedYear = parsedYear;
    }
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
    Year: normalizedYear,
    Details: typeof record.Details === "string" ? record.Details : "",
  };

  if (typeof record.Relevance === "number") {
    normalized.Relevance = record.Relevance;
  }

  if (typeof record.PublishDate === "string" && record.PublishDate.trim()) {
    const parsedDate = Date.parse(record.PublishDate.trim());
    normalized.PublishDate = Number.isNaN(parsedDate)
      ? null
      : record.PublishDate.trim();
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
    normalized.DownloadLink = isValidHttpUrl(record.DownloadLink)
      ? record.DownloadLink.trim()
      : null;
  }

  // Additive Jackett metadata fields
  if (record.Imdb !== undefined && record.Imdb !== null) {
    if (
      typeof record.Imdb === "number" &&
      Number.isInteger(record.Imdb) &&
      record.Imdb > 0
    ) {
      normalized.Imdb = record.Imdb;
    } else if (typeof record.Imdb === "string") {
      const trimmedImdb = record.Imdb.trim();
      if (/^tt\d{5,}$/i.test(trimmedImdb)) {
        normalized.Imdb = trimmedImdb.toLowerCase();
      } else if (/^\d{5,}$/.test(trimmedImdb)) {
        normalized.Imdb = Number(trimmedImdb);
      } else {
        normalized.Imdb = null;
      }
    } else {
      normalized.Imdb = null;
    }
  }

  if (record.TMDb !== undefined && record.TMDb !== null) {
    const parsed = parseFiniteNumber(record.TMDb);
    normalized.TMDb =
      parsed !== null && Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }

  if (record.TVDBId !== undefined && record.TVDBId !== null) {
    const parsed = parseFiniteNumber(record.TVDBId);
    normalized.TVDBId =
      parsed !== null && Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }

  if (record.Poster !== undefined && record.Poster !== null) {
    normalized.Poster = isValidHttpUrl(record.Poster)
      ? record.Poster.trim()
      : null;
  }

  if (record.Files !== undefined && record.Files !== null) {
    const parsed = parseFiniteNumber(record.Files);
    normalized.Files =
      parsed !== null && Number.isInteger(parsed) && parsed >= 0
        ? parsed
        : null;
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

  if (typeof record.TrackerType === "string" && record.TrackerType.trim()) {
    normalized.TrackerType = record.TrackerType.trim();
  }

  if (typeof record.Description === "string" && record.Description.trim()) {
    normalized.Description = record.Description.trim();
  }

  if (Array.isArray(record.Genres)) {
    const genres = Array.from(
      new Set(
        record.Genres.filter(
          (g): g is string => typeof g === "string" && g.trim().length > 0
        ).map((g) => g.trim())
      )
    );
    if (genres.length > 0) {
      normalized.Genres = genres;
    }
  }

  if (Array.isArray(record.Tags)) {
    const tags = Array.from(
      new Set(
        record.Tags.filter(
          (t): t is string => typeof t === "string" && t.trim().length > 0
        ).map((t) => t.trim())
      )
    );
    if (tags.length > 0) {
      normalized.Tags = tags;
    }
  }

  if (record.Comments !== undefined && record.Comments !== null) {
    normalized.Comments = isValidHttpUrl(record.Comments)
      ? record.Comments.trim()
      : null;
  }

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
