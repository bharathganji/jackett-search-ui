import { useId } from "react";

import { InlineFieldError } from "@/components/ui/inline-field-error";
import { Input } from "@/components/ui/input";
import { extractMediaIdFromField, parseMediaUrl } from "@/lib/smartQueryParser";
import {
  SEARCH_YEAR_MAX,
  SEARCH_YEAR_MIN,
  normalizePositiveIntString,
} from "@/lib/structuredSearch";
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
  const imdbErrorId = useId();
  const tmdbInputId = useId();
  const tmdbErrorId = useId();
  const tvdbInputId = useId();
  const tvdbErrorId = useId();
  const yearInputId = useId();
  const yearErrorId = useId();
  const seasonInputId = useId();
  const epInputId = useId();

  const isMovie = value.searchType === "movie";
  const isTv = value.searchType === "tvsearch";

  const imdbCheck = extractMediaIdFromField("imdb", value.imdbId);
  const tmdbCheck = extractMediaIdFromField("tmdb", value.tmdbId);
  const tvdbCheck = extractMediaIdFromField("tvdb", value.tvdbId);
  const yearValid =
    !value.year.trim() ||
    Boolean(
      normalizePositiveIntString(value.year, SEARCH_YEAR_MIN, SEARCH_YEAR_MAX)
    );

  const normalizeField = (field: "imdb" | "tmdb" | "tvdb", raw: string) => {
    const parsedUrl = parseMediaUrl(raw);
    const check = extractMediaIdFromField(field, raw);
    if (!check.valid) return;
    if (field === "imdb") {
      onChange({ ...value, imdbId: check.normalized });
    } else if (field === "tmdb") {
      onChange({
        ...value,
        tmdbId: check.normalized,
        ...(parsedUrl && parsedUrl.provider === "tmdb"
          ? { searchType: parsedUrl.searchType }
          : {}),
      });
    } else {
      onChange({ ...value, tvdbId: check.normalized });
    }
  };

  return (
    <div className="flex flex-wrap items-start gap-2 rounded-2xl border border-border/70 bg-secondary/20 px-3 py-2.5">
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
          aria-invalid={!imdbCheck.valid}
          aria-describedby={
            !imdbCheck.valid && imdbCheck.hint ? imdbErrorId : undefined
          }
          value={value.imdbId}
          onChange={(e) => onChange({ ...value, imdbId: e.target.value })}
          onBlur={(e) => normalizeField("imdb", e.target.value)}
          onPaste={(e) => {
            const pasted = e.clipboardData?.getData("text") ?? "";
            const check = extractMediaIdFromField("imdb", pasted);
            if (check.valid && check.normalized !== pasted.trim()) {
              e.preventDefault();
              normalizeField("imdb", pasted);
            }
          }}
        />
        {!imdbCheck.valid && imdbCheck.hint && (
          <InlineFieldError
            as="span"
            id={imdbErrorId}
            message={imdbCheck.hint}
            className="text-[10px]"
          />
        )}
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
          aria-invalid={!tmdbCheck.valid}
          aria-describedby={
            !tmdbCheck.valid && tmdbCheck.hint ? tmdbErrorId : undefined
          }
          value={value.tmdbId}
          onChange={(e) => onChange({ ...value, tmdbId: e.target.value })}
          onBlur={(e) => normalizeField("tmdb", e.target.value)}
          onPaste={(e) => {
            const pasted = e.clipboardData?.getData("text") ?? "";
            const check = extractMediaIdFromField("tmdb", pasted);
            if (check.valid && check.normalized !== pasted.trim()) {
              e.preventDefault();
              normalizeField("tmdb", pasted);
            }
          }}
        />
        {!tmdbCheck.valid && tmdbCheck.hint && (
          <InlineFieldError
            as="span"
            id={tmdbErrorId}
            message={tmdbCheck.hint}
            className="text-[10px]"
          />
        )}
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
            min={SEARCH_YEAR_MIN}
            max={SEARCH_YEAR_MAX}
            placeholder="1999"
            aria-invalid={!yearValid}
            aria-describedby={!yearValid ? yearErrorId : undefined}
            value={value.year}
            onChange={(e) =>
              onChange({ ...value, year: e.target.value.trim() })
            }
          />
          {!yearValid && (
            <InlineFieldError
              as="span"
              id={yearErrorId}
              message={`${SEARCH_YEAR_MIN}–${SEARCH_YEAR_MAX}`}
              className="text-[10px]"
            />
          )}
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
              aria-invalid={!tvdbCheck.valid}
              aria-describedby={
                !tvdbCheck.valid && tvdbCheck.hint ? tvdbErrorId : undefined
              }
              value={value.tvdbId}
              onChange={(e) => onChange({ ...value, tvdbId: e.target.value })}
              onBlur={(e) => normalizeField("tvdb", e.target.value)}
              onPaste={(e) => {
                const pasted = e.clipboardData?.getData("text") ?? "";
                const check = extractMediaIdFromField("tvdb", pasted);
                if (check.valid && check.normalized !== pasted.trim()) {
                  e.preventDefault();
                  normalizeField("tvdb", pasted);
                }
              }}
            />
            {!tvdbCheck.valid && tvdbCheck.hint && (
              <InlineFieldError
                as="span"
                id={tvdbErrorId}
                message={tvdbCheck.hint}
                className="text-[10px]"
              />
            )}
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
