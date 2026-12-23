import type { FacetMatchCounts } from "@/hooks/useFilteredResults";
import type { StructuredFacetFilters } from "@/types/search";

interface LanguageEditionFacetStripProps {
  facets: StructuredFacetFilters;
  onFacetsChange: (
    updater:
      | StructuredFacetFilters
      | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
  ) => void;
  facetCounts: FacetMatchCounts;
  availableLanguages: string[];
  availableAudioFlags: string[];
  availableEditions: string[];
  onAltExclude?: ((term: string) => void) | undefined;
}

export function LanguageEditionFacetStrip({
  facets,
  onFacetsChange,
  facetCounts,
  availableLanguages,
  availableAudioFlags,
  availableEditions,
  onAltExclude,
}: LanguageEditionFacetStripProps) {
  const hasLangAudio =
    availableAudioFlags.length > 0 ||
    availableLanguages.length > 0 ||
    (facets.audioFlags?.length ?? 0) > 0 ||
    (facets.languages?.length ?? 0) > 0;
  const hasEditions =
    availableEditions.length > 0 || (facets.editions?.length ?? 0) > 0;

  if (!hasLangAudio && !hasEditions) {
    return null;
  }

  const toggleListFacet = (
    e: React.MouseEvent<HTMLButtonElement>,
    field: "languages" | "audioFlags" | "editions",
    value: string
  ) => {
    if (e.altKey && onAltExclude) {
      e.preventDefault();
      onAltExclude(value);
      return;
    }
    onFacetsChange((prev) => {
      const current = prev[field] ?? [];
      const next = current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value];
      return { ...prev, [field]: next };
    });
  };

  return (
    <div
      role="group"
      aria-label="Language, audio flag, and edition filters"
      className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide scroll-fade-r-mobile pb-0.5 pr-6 sm:flex-wrap sm:overflow-visible sm:pr-0"
    >
      {hasLangAudio && (
        <>
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-muted-foreground pr-1">
            Language &amp; Audio
          </span>

          {availableAudioFlags.map((flag) => {
            const active = (facets.audioFlags ?? []).includes(flag);
            const count = facetCounts.audioFlags[flag] ?? 0;
            if (count === 0 && !active) return null;
            return (
              <button
                key={`flag-${flag}`}
                type="button"
                aria-pressed={active}
                title="Click to filter · Alt+click to exclude"
                onClick={(e) => toggleListFacet(e, "audioFlags", flag)}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
                }`}
              >
                {flag} ({count})
              </button>
            );
          })}

          {availableLanguages.map((lang) => {
            const active = (facets.languages ?? []).includes(lang);
            const count = facetCounts.languages[lang] ?? 0;
            if (count === 0 && !active) return null;
            return (
              <button
                key={`lang-${lang}`}
                type="button"
                aria-pressed={active}
                title="Click to filter · Alt+click to exclude"
                onClick={(e) => toggleListFacet(e, "languages", lang)}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
                }`}
              >
                {lang} ({count})
              </button>
            );
          })}
        </>
      )}

      {hasEditions && (
        <>
          {hasLangAudio && (
            <span
              aria-hidden="true"
              className="mx-1 h-4 w-px bg-border/60 shrink-0"
            />
          )}
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-muted-foreground pr-1">
            Edition
          </span>

          {availableEditions.map((edition) => {
            const active = (facets.editions ?? []).includes(edition);
            const count = facetCounts.editions[edition] ?? 0;
            if (count === 0 && !active) return null;
            return (
              <button
                key={`ed-${edition}`}
                type="button"
                aria-pressed={active}
                title="Click to filter · Alt+click to exclude"
                onClick={(e) => toggleListFacet(e, "editions", edition)}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-background text-foreground/80 border-control-border hover:bg-secondary/60"
                }`}
              >
                {edition} ({count})
              </button>
            );
          })}
        </>
      )}
    </div>
  );
}
