import type { MouseEvent } from "react";

import type { FacetMatchCounts } from "@/hooks/useFilteredResults";
import type { StructuredFacetFilters } from "@/types/search";

type ContextualFacetField =
  "musicFormats" | "musicMedia" | "bookFormats" | "genres" | "tags";

interface ContextualFacetChipsProps {
  facets: StructuredFacetFilters;
  facetCounts: FacetMatchCounts;
  onFacetsChange: (
    updater:
      | StructuredFacetFilters
      | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
  ) => void;
  onAltExclude: (term: string) => void;
  availableMusicFormats: string[];
  availableMusicMedia: string[];
  availableBookFormats: string[];
  availableGenres: string[];
  availableTags: string[];
}

function mergeOptions(
  available: readonly string[],
  active: readonly string[] | undefined
): string[] {
  if (!active || active.length === 0) return [...available];
  const seen = new Set(available.map((v) => v.toLowerCase()));
  const merged = [...available];
  for (const val of active) {
    if (!seen.has(val.toLowerCase())) {
      seen.add(val.toLowerCase());
      merged.push(val);
    }
  }
  return merged;
}

export function ContextualFacetChips({
  facets,
  facetCounts,
  onFacetsChange,
  onAltExclude,
  availableMusicFormats,
  availableMusicMedia,
  availableBookFormats,
  availableGenres,
  availableTags,
}: ContextualFacetChipsProps) {
  const musicFormats = mergeOptions(availableMusicFormats, facets.musicFormats);
  const musicMedia = mergeOptions(availableMusicMedia, facets.musicMedia);
  const bookFormats = mergeOptions(availableBookFormats, facets.bookFormats);
  const genres = mergeOptions(availableGenres, facets.genres);
  const tags = mergeOptions(availableTags, facets.tags);

  const hasMusic = musicFormats.length > 0 || musicMedia.length > 0;
  const hasBook = bookFormats.length > 0;
  const hasMetadata = genres.length > 0 || tags.length > 0;

  if (!hasMusic && !hasBook && !hasMetadata) return null;

  const toggleFieldValue = (
    e: MouseEvent<HTMLButtonElement>,
    field: ContextualFacetField,
    value: string
  ) => {
    if (e.altKey) {
      e.preventDefault();
      onAltExclude(value);
      return;
    }
    const lower = value.toLowerCase();
    onFacetsChange((prev) => {
      const current = prev[field] ?? [];
      const exists = current.some((v) => v.toLowerCase() === lower);
      const next = exists
        ? current.filter((v) => v.toLowerCase() !== lower)
        : [...current, value];
      return { ...prev, [field]: next };
    });
  };

  const renderChip = (
    field: ContextualFacetField,
    value: string,
    count: number,
    active: boolean,
    prefix?: string
  ) => {
    if (count === 0 && !active) return null;
    return (
      <button
        key={`${field}:${value}`}
        type="button"
        aria-pressed={active}
        disabled={count === 0 && !active}
        title="Click to filter · Alt+click to exclude"
        onClick={(e) => toggleFieldValue(e, field, value)}
        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
          active
            ? "bg-primary text-primary-foreground border-primary shadow-xs"
            : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
        }`}
      >
        {prefix ? `${prefix}${value}` : value} ({count})
      </button>
    );
  };

  return (
    <>
      {hasMusic && (
        <>
          <span
            aria-hidden="true"
            className="mx-1 h-4 w-px bg-border/60 shrink-0"
          />
          {musicFormats.map((fmt) =>
            renderChip(
              "musicFormats",
              fmt,
              facetCounts.musicFormats[fmt] ?? 0,
              (facets.musicFormats ?? []).includes(fmt)
            )
          )}
          {musicMedia.map((media) =>
            renderChip(
              "musicMedia",
              media,
              facetCounts.musicMedia[media] ?? 0,
              (facets.musicMedia ?? []).includes(media)
            )
          )}
        </>
      )}

      {hasBook && (
        <>
          <span
            aria-hidden="true"
            className="mx-1 h-4 w-px bg-border/60 shrink-0"
          />
          {bookFormats.map((fmt) =>
            renderChip(
              "bookFormats",
              fmt,
              facetCounts.bookFormats[fmt] ?? 0,
              (facets.bookFormats ?? []).includes(fmt)
            )
          )}
        </>
      )}

      {hasMetadata && (
        <>
          <span
            aria-hidden="true"
            className="mx-1 h-4 w-px bg-border/60 shrink-0"
          />
          {genres.map((genre) => {
            const lower = genre.toLowerCase();
            return renderChip(
              "genres",
              genre,
              facetCounts.genres[lower] ?? 0,
              (facets.genres ?? []).some((g) => g.toLowerCase() === lower)
            );
          })}
          {tags.map((tag) => {
            const lower = tag.toLowerCase();
            return renderChip(
              "tags",
              tag,
              facetCounts.tags[lower] ?? 0,
              (facets.tags ?? []).some((t) => t.toLowerCase() === lower),
              "#"
            );
          })}
        </>
      )}
    </>
  );
}
