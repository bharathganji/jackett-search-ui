/**
 * Lightweight timestamp formatter for saved search watchlist check ages.
 *
 * Kept free of search pipeline imports so landing-page components such as
 * SearchSuggestions can format relative timestamps without pulling in SSE or
 * result-normalizer chunks.
 */
export function formatWatchlistAge(
  lastRunAt?: number,
  nowMs: number = Date.now()
): string {
  if (
    typeof lastRunAt !== "number" ||
    !Number.isFinite(lastRunAt) ||
    lastRunAt <= 0
  ) {
    return "Never run";
  }
  const diffSec = Math.max(0, Math.floor((nowMs - lastRunAt) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}
