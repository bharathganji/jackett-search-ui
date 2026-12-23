import { useEffect, useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { StructuredFacetFilters } from "@/types/search";

interface CustomRangePopoverFormProps {
  facets: StructuredFacetFilters;
  onFacetsChange: (
    updater:
      | StructuredFacetFilters
      | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
  ) => void;
  onClose: () => void;
}

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

export function CustomRangePopoverForm({
  facets,
  onFacetsChange,
  onClose,
}: CustomRangePopoverFormProps) {
  const minGbId = useId();
  const maxGbId = useId();
  const minSeedsId = useId();
  const sizeErrorId = useId();

  const [minGbInput, setMinGbInput] = useState(
    facets.minGB !== null && facets.minGB !== undefined
      ? String(facets.minGB)
      : ""
  );
  const [maxGbInput, setMaxGbInput] = useState(
    facets.maxGB !== null && facets.maxGB !== undefined
      ? String(facets.maxGB)
      : ""
  );
  const [minSeedsInput, setMinSeedsInput] = useState(
    facets.minSeeders !== null ? String(facets.minSeeders) : ""
  );

  useEffect(() => {
    setMinGbInput(
      facets.minGB !== null && facets.minGB !== undefined
        ? String(facets.minGB)
        : ""
    );
    setMaxGbInput(
      facets.maxGB !== null && facets.maxGB !== undefined
        ? String(facets.maxGB)
        : ""
    );
    setMinSeedsInput(
      facets.minSeeders !== null ? String(facets.minSeeders) : ""
    );
  }, [facets.minGB, facets.maxGB, facets.minSeeders]);

  const parsedMinGb = parseOptionalNumber(minGbInput);
  const parsedMaxGb = parseOptionalNumber(maxGbInput);
  const parsedMinSeeds = parseOptionalNumber(minSeedsInput);
  const isInvalidSizeRange =
    parsedMinGb !== null && parsedMaxGb !== null && parsedMinGb > parsedMaxGb;

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (isInvalidSizeRange) return;
    const nextMinSeeds =
      parsedMinSeeds !== null && parsedMinSeeds > 0
        ? Math.floor(parsedMinSeeds)
        : null;
    onFacetsChange((prev) => ({
      ...prev,
      minGB: parsedMinGb,
      maxGB: parsedMaxGb,
      sizePreset:
        parsedMinGb !== null || parsedMaxGb !== null ? null : prev.sizePreset,
      minSeeders: nextMinSeeds,
    }));
    onClose();
  };

  const handleClear = () => {
    setMinGbInput("");
    setMaxGbInput("");
    setMinSeedsInput("");
    onFacetsChange((prev) => ({
      ...prev,
      minGB: null,
      maxGB: null,
      minSeeders: null,
    }));
    onClose();
  };

  return (
    <form onSubmit={handleApply} className="space-y-3">
      <div className="text-xs font-bold text-foreground">
        Custom Size &amp; Seeders
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <label
            htmlFor={minGbId}
            className="text-[11px] font-semibold text-muted-foreground"
          >
            Min size (GB)
          </label>
          <Input
            id={minGbId}
            size="sm"
            type="number"
            min={0}
            step="0.5"
            inputMode="decimal"
            placeholder="0"
            value={minGbInput}
            onChange={(e) => setMinGbInput(e.target.value)}
            aria-invalid={isInvalidSizeRange || undefined}
            aria-describedby={isInvalidSizeRange ? sizeErrorId : undefined}
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor={maxGbId}
            className="text-[11px] font-semibold text-muted-foreground"
          >
            Max size (GB)
          </label>
          <Input
            id={maxGbId}
            size="sm"
            type="number"
            min={0}
            step="0.5"
            inputMode="decimal"
            placeholder="50"
            value={maxGbInput}
            onChange={(e) => setMaxGbInput(e.target.value)}
            aria-invalid={isInvalidSizeRange || undefined}
            aria-describedby={isInvalidSizeRange ? sizeErrorId : undefined}
          />
        </div>
      </div>

      {isInvalidSizeRange && (
        <p
          id={sizeErrorId}
          role="alert"
          className="text-[11px] font-medium text-destructive"
        >
          Min size cannot exceed max size.
        </p>
      )}

      <div className="space-y-1">
        <label
          htmlFor={minSeedsId}
          className="text-[11px] font-semibold text-muted-foreground"
        >
          Min seeders
        </label>
        <Input
          id={minSeedsId}
          size="sm"
          type="number"
          min={0}
          step="1"
          inputMode="numeric"
          placeholder="e.g. 15"
          value={minSeedsInput}
          onChange={(e) => setMinSeedsInput(e.target.value)}
        />
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2.5 text-xs"
          onClick={handleClear}
        >
          Clear
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isInvalidSizeRange}
          className="h-7 px-3 text-xs"
        >
          Apply
        </Button>
      </div>
    </form>
  );
}
