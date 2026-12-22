import { useCallback, useDeferredValue, useState } from "react";

import type { SortDirection, SortField } from "@/hooks/useUrlSearchState";
import { DEFAULT_FACET_FILTERS } from "@/lib/facetDefaults";
import { DEFAULT_QUALITY_PRESET } from "@/lib/qualityPresets";
import type { QualityPresetId, StructuredFacetFilters } from "@/types/search";

interface UseControlledResultsFiltersOptions {
  filterInput?: string | undefined;
  onFilterInputChange?:
    ((value: string | ((prev: string) => string)) => void) | undefined;
  sortField?: SortField | undefined;
  sortDirection?: SortDirection | undefined;
  onSortChange?:
    ((field: SortField, direction: SortDirection) => void) | undefined;
  qualityPreset?: QualityPresetId | undefined;
  onQualityPresetChange?: ((preset: QualityPresetId) => void) | undefined;
  facetFilters?: StructuredFacetFilters | undefined;
  onFacetFiltersChange?:
    | ((
        updater:
          | StructuredFacetFilters
          | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
      ) => void)
    | undefined;
}

export function useControlledResultsFilters({
  filterInput: controlledFilterInput,
  onFilterInputChange,
  sortField: controlledSortField,
  sortDirection: controlledSortDirection,
  onSortChange,
  qualityPreset: controlledQualityPreset,
  onQualityPresetChange,
  facetFilters: controlledFacets,
  onFacetFiltersChange,
}: UseControlledResultsFiltersOptions) {
  const [localFilterInput, setLocalFilterInput] = useState("");
  const filterInput =
    controlledFilterInput !== undefined
      ? controlledFilterInput
      : localFilterInput;
  const setFilterInput = useCallback(
    (next: string | ((prev: string) => string)) => {
      if (onFilterInputChange) onFilterInputChange(next);
      else setLocalFilterInput(next);
    },
    [onFilterInputChange]
  );

  const deferredFilter = useDeferredValue(filterInput);
  const isFiltering = filterInput !== deferredFilter;

  const [localSort, setLocalSort] = useState<{
    field: SortField;
    direction: SortDirection;
  }>({ field: "Seeders", direction: "desc" });
  const sortField = controlledSortField ?? localSort.field;
  const sortDirection = controlledSortDirection ?? localSort.direction;

  const [localQualityPreset, setLocalQualityPreset] = useState<QualityPresetId>(
    DEFAULT_QUALITY_PRESET
  );
  const qualityPreset = controlledQualityPreset ?? localQualityPreset;
  const setQualityPreset = useCallback(
    (next: QualityPresetId) => {
      if (onQualityPresetChange) onQualityPresetChange(next);
      else setLocalQualityPreset(next);
    },
    [onQualityPresetChange]
  );

  const [localFacets, setLocalFacets] = useState<StructuredFacetFilters>(
    DEFAULT_FACET_FILTERS
  );
  const facets = controlledFacets ?? localFacets;
  const setFacets = useCallback(
    (
      updater:
        | StructuredFacetFilters
        | ((prev: StructuredFacetFilters) => StructuredFacetFilters)
    ) => {
      if (onFacetFiltersChange) onFacetFiltersChange(updater);
      else setLocalFacets(updater);
    },
    [onFacetFiltersChange]
  );

  const handleSort = useCallback(
    (field: SortField) => {
      const nextDir: SortDirection =
        sortField === field
          ? sortDirection === "asc"
            ? "desc"
            : "asc"
          : "desc";
      if (onSortChange) onSortChange(field, nextDir);
      else setLocalSort({ field, direction: nextDir });
    },
    [onSortChange, sortDirection, sortField]
  );

  const handleSortSelect = useCallback(
    (field: SortField, direction: SortDirection) => {
      if (onSortChange) onSortChange(field, direction);
      else setLocalSort({ field, direction });
    },
    [onSortChange]
  );

  return {
    filterInput,
    setFilterInput,
    deferredFilter,
    isFiltering,
    sortField,
    sortDirection,
    qualityPreset,
    setQualityPreset,
    handleSort,
    handleSortSelect,
    facets,
    setFacets,
  };
}
