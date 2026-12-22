import type { MouseEvent } from "react";

import {
  CODEC_FACET_OPTIONS,
  type FacetMatchCounts,
  HDR_FACET_OPTIONS,
  QUALITY_FACET_OPTIONS,
  SOURCE_FACET_OPTIONS,
} from "@/hooks/useFilteredResults";
import type { StructuredFacetFilters } from "@/types/search";

interface VideoFacetChipsProps {
  facets: StructuredFacetFilters;
  facetCounts: FacetMatchCounts;
  onToggleTag: (
    e: MouseEvent<HTMLButtonElement>,
    field: "qualities" | "codecs" | "sources" | "hdr",
    tag: string
  ) => void;
}

export function VideoFacetChips({
  facets,
  facetCounts,
  onToggleTag,
}: VideoFacetChipsProps) {
  return (
    <>
      <span
        aria-hidden="true"
        className="mx-1 h-4 w-px bg-border/60 shrink-0"
      />

      {QUALITY_FACET_OPTIONS.map((q) => {
        const active = facets.qualities.includes(q);
        const count = facetCounts.qualities[q] ?? 0;
        if (q === "480p" && count === 0 && !active) return null;
        return (
          <button
            key={q}
            type="button"
            aria-pressed={active}
            disabled={count === 0 && !active}
            title="Click to filter · Alt+click to exclude"
            onClick={(e) => onToggleTag(e, "qualities", q)}
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
              active
                ? "bg-primary text-primary-foreground border-primary shadow-xs"
                : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
            }`}
          >
            {q} ({count})
          </button>
        );
      })}

      {CODEC_FACET_OPTIONS.map((c) => {
        const active = facets.codecs.includes(c);
        const count = facetCounts.codecs[c] ?? 0;
        if (c === "AV1" && count === 0 && !active) return null;
        return (
          <button
            key={c}
            type="button"
            aria-pressed={active}
            disabled={count === 0 && !active}
            title="Click to filter · Alt+click to exclude"
            onClick={(e) => onToggleTag(e, "codecs", c)}
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
              active
                ? "bg-primary text-primary-foreground border-primary shadow-xs"
                : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
            }`}
          >
            {c} ({count})
          </button>
        );
      })}

      {SOURCE_FACET_OPTIONS.map((s) => {
        const active = facets.sources.includes(s);
        const count = facetCounts.sources[s] ?? 0;
        if (count === 0 && !active) return null;
        return (
          <button
            key={s}
            type="button"
            aria-pressed={active}
            title="Click to filter · Alt+click to exclude"
            onClick={(e) => onToggleTag(e, "sources", s)}
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
              active
                ? "bg-primary text-primary-foreground border-primary shadow-xs"
                : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
            }`}
          >
            {s} ({count})
          </button>
        );
      })}

      {HDR_FACET_OPTIONS.map((h) => {
        const active = facets.hdr.includes(h);
        const count = facetCounts.hdr[h] ?? 0;
        if (count === 0 && !active) return null;
        return (
          <button
            key={h}
            type="button"
            aria-pressed={active}
            title="Click to filter · Alt+click to exclude"
            onClick={(e) => onToggleTag(e, "hdr", h)}
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
              active
                ? "bg-primary text-primary-foreground border-primary shadow-xs"
                : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
            }`}
          >
            {h} ({count})
          </button>
        );
      })}
    </>
  );
}
