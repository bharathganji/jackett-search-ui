import { memo, useId, useRef } from "react";

import { Film, Globe, Tv, X } from "lucide-react";

import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import {
  DEFAULT_STRUCTURED_SEARCH_PARAMS,
  type SearchType,
  type StructuredSearchParams,
  hasStructuredSearchParams,
} from "@/types/search";

interface StructuredSearchControlsProps {
  value: StructuredSearchParams;
  onChange: (next: StructuredSearchParams) => void;
}

const MODE_OPTIONS: ReadonlyArray<{
  id: SearchType;
  label: string;
  icon: typeof Globe;
}> = [
  { id: "search", label: "All", icon: Globe },
  { id: "movie", label: "Movie", icon: Film },
  { id: "tvsearch", label: "TV", icon: Tv },
];

export const StructuredSearchControls = memo(function StructuredSearchControls({
  value,
  onChange,
}: StructuredSearchControlsProps) {
  const imdbInputId = useId();
  const tmdbInputId = useId();
  const tvdbInputId = useId();
  const yearInputId = useId();
  const seasonInputId = useId();
  const epInputId = useId();
  const allModeBtnRef = useRef<HTMLButtonElement>(null);
  const { scheduleFocus } = useFocusRestoration();

  const isMovie = value.searchType === "movie";
  const isTv = value.searchType === "tvsearch";
  const isStructuredMode = isMovie || isTv;
  const hasAnyStructured = hasStructuredSearchParams(value);

  const handleModeChange = (nextMode: SearchType) => {
    if (nextMode === value.searchType) return;
    if (nextMode === "search") {
      onChange({ ...DEFAULT_STRUCTURED_SEARCH_PARAMS });
      return;
    }
    onChange({
      ...value,
      searchType: nextMode,
      ...(nextMode === "movie"
        ? { tvdbId: "", season: "", ep: "" }
        : { year: "" }),
    });
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div
          role="group"
          aria-label="Media type"
          className="inline-flex items-center rounded-full border border-border/80 bg-secondary/30 p-0.5"
        >
          {MODE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = value.searchType === opt.id;
            return (
              <button
                key={opt.id}
                ref={opt.id === "search" ? allModeBtnRef : undefined}
                type="button"
                aria-pressed={active}
                onClick={() => handleModeChange(opt.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        {hasAnyStructured && (
          <button
            type="button"
            onClick={() => {
              onChange({ ...DEFAULT_STRUCTURED_SEARCH_PARAMS });
              scheduleFocus(allModeBtnRef);
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-destructive transition-colors"
          >
            <X className="h-3 w-3" aria-hidden="true" />
            Reset structured fields
          </button>
        )}
      </div>

      {isStructuredMode && (
        <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-border/70 bg-secondary/20 px-3 py-2.5">
          <div className="flex flex-col gap-1 min-w-[120px] flex-1 sm:flex-none sm:w-32">
            <label
              htmlFor={imdbInputId}
              className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              IMDb ID
            </label>
            <input
              id={imdbInputId}
              type="text"
              inputMode="text"
              placeholder="tt0133093"
              value={value.imdbId}
              onChange={(e) => onChange({ ...value, imdbId: e.target.value })}
              className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-ring/40"
            />
          </div>

          <div className="flex flex-col gap-1 min-w-[100px] flex-1 sm:flex-none sm:w-28">
            <label
              htmlFor={tmdbInputId}
              className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              TMDb ID
            </label>
            <input
              id={tmdbInputId}
              type="text"
              inputMode="numeric"
              placeholder="603"
              value={value.tmdbId}
              onChange={(e) => onChange({ ...value, tmdbId: e.target.value })}
              className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-ring/40"
            />
          </div>

          {isMovie && (
            <div className="flex flex-col gap-1 w-24">
              <label
                htmlFor={yearInputId}
                className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Year
              </label>
              <input
                id={yearInputId}
                type="number"
                min={1900}
                max={2099}
                placeholder="1999"
                value={value.year}
                onChange={(e) =>
                  onChange({ ...value, year: e.target.value.trim() })
                }
                className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-ring/40"
              />
            </div>
          )}

          {isTv && (
            <>
              <div className="flex flex-col gap-1 min-w-[100px] flex-1 sm:flex-none sm:w-28">
                <label
                  htmlFor={tvdbInputId}
                  className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  TVDB ID
                </label>
                <input
                  id={tvdbInputId}
                  type="text"
                  inputMode="numeric"
                  placeholder="81189"
                  value={value.tvdbId}
                  onChange={(e) =>
                    onChange({ ...value, tvdbId: e.target.value })
                  }
                  className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-ring/40"
                />
              </div>

              <div className="flex flex-col gap-1 w-20">
                <label
                  htmlFor={seasonInputId}
                  className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Season
                </label>
                <input
                  id={seasonInputId}
                  type="number"
                  min={0}
                  max={99}
                  placeholder="1"
                  value={value.season}
                  onChange={(e) =>
                    onChange({ ...value, season: e.target.value.trim() })
                  }
                  className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-ring/40"
                />
              </div>

              <div className="flex flex-col gap-1 w-24">
                <label
                  htmlFor={epInputId}
                  className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Episode
                </label>
                <input
                  id={epInputId}
                  type="text"
                  placeholder="1"
                  value={value.ep}
                  onChange={(e) =>
                    onChange({ ...value, ep: e.target.value.trim() })
                  }
                  className="h-8 rounded-lg border border-input bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-ring/40"
                />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
});
