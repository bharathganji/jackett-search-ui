const SAVED_TORRENTS_STORAGE_KEY = "jackett-saved-torrents";

/**
 * Lightweight count-only reader for the initial Header badge before
 * `useSavedTorrents` (and `resultNormalizer`) is lazy-loaded.
 */
export function readInitialSavedTorrentsCount(): number {
  if (typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(SAVED_TORRENTS_STORAGE_KEY);
    if (!raw) return 0;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return 0;
    let count = 0;
    for (const item of parsed) {
      if (
        item &&
        typeof item === "object" &&
        !Array.isArray(item) &&
        typeof (item as { Title?: unknown }).Title === "string" &&
        (item as { Title: string }).Title.trim().length > 0
      ) {
        count++;
      }
    }
    return count;
  } catch {
    return 0;
  }
}
