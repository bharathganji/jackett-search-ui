import { useId } from "react";

import { Input } from "@/components/ui/input";
import type { StructuredSearchParams } from "@/types/search";

export interface StructuredSearchInputsProps {
  value: StructuredSearchParams;
  onChange: (next: StructuredSearchParams) => void;
}

export function StructuredSearchInputs({
  value,
  onChange,
}: StructuredSearchInputsProps) {
  const imdbInputId = useId();
  const tmdbInputId = useId();
  const tvdbInputId = useId();
  const yearInputId = useId();
  const seasonInputId = useId();
  const epInputId = useId();

  const isMovie = value.searchType === "movie";
  const isTv = value.searchType === "tvsearch";

  return (
    <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-border/70 bg-secondary/20 px-3 py-2.5">
      <div className="flex flex-col gap-1 min-w-[120px] flex-1 sm:flex-none sm:w-32">
        <label
          htmlFor={imdbInputId}
          className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
        >
          IMDb ID
        </label>
        <Input
          id={imdbInputId}
          size="sm"
          type="text"
          inputMode="text"
          placeholder="tt0133093"
          value={value.imdbId}
          onChange={(e) => onChange({ ...value, imdbId: e.target.value })}
        />
      </div>

      <div className="flex flex-col gap-1 min-w-[100px] flex-1 sm:flex-none sm:w-28">
        <label
          htmlFor={tmdbInputId}
          className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
        >
          TMDb ID
        </label>
        <Input
          id={tmdbInputId}
          size="sm"
          type="text"
          inputMode="numeric"
          placeholder="603"
          value={value.tmdbId}
          onChange={(e) => onChange({ ...value, tmdbId: e.target.value })}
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
          <Input
            id={yearInputId}
            size="sm"
            type="number"
            min={1900}
            max={2099}
            placeholder="1999"
            value={value.year}
            onChange={(e) =>
              onChange({ ...value, year: e.target.value.trim() })
            }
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
            <Input
              id={tvdbInputId}
              size="sm"
              type="text"
              inputMode="numeric"
              placeholder="81189"
              value={value.tvdbId}
              onChange={(e) => onChange({ ...value, tvdbId: e.target.value })}
            />
          </div>

          <div className="flex flex-col gap-1 w-20">
            <label
              htmlFor={seasonInputId}
              className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Season
            </label>
            <Input
              id={seasonInputId}
              size="sm"
              type="number"
              min={0}
              max={99}
              placeholder="1"
              value={value.season}
              onChange={(e) =>
                onChange({ ...value, season: e.target.value.trim() })
              }
            />
          </div>

          <div className="flex flex-col gap-1 w-24">
            <label
              htmlFor={epInputId}
              className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              Episode
            </label>
            <Input
              id={epInputId}
              size="sm"
              type="text"
              placeholder="1"
              value={value.ep}
              onChange={(e) =>
                onChange({ ...value, ep: e.target.value.trim() })
              }
            />
          </div>
        </>
      )}
    </div>
  );
}

export default StructuredSearchInputs;
