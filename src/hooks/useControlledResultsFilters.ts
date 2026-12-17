import { useCallback, useDeferredValue, useState } from "react";

import type { SortDirection, SortField } from "@/hooks/useUrlSearchState";
import {
  DEFAULT_FACET_FILTERS,
  type StructuredFacetFilters,
} from "@/types/search";

interface UseControlledResultsFiltersOptions {
  filterInput?: string | undefined;
  onFilterInputChange?: ((value: string) => void) | undefined;
  sortField?: SortField | undefined;
  sortDirection?: SortDirection | undefined;
  onSortChange?:
    ((field: SortField, direction: SortDirection) => void) | undefined;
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
  facetFilters: controlledFacets,
  onFacetFiltersChange,
}: UseControlledResultsFiltersOptions) {
  const [localFilterInput, setLocalFilterInput] = useState("");
  const filterInput =
    controlledFilterInput !== undefined
      ? controlledFilterInput
      : localFilterInput;
  const setFilterInput = useCallback(
    (next: string) => {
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
    handleSort,
    handleSortSelect,
    facets,
    setFacets,
  };
}
