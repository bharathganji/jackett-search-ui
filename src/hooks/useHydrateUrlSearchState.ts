import { type MutableRefObject, useCallback, useEffect } from "react";

import type { SearchPipelineHandle } from "@/components/lazy/SearchPipelineController";
import { normalizeStructuredSearchParams } from "@/lib/structuredSearch";
import type { SortDirection, SortField } from "@/lib/urlSearchStateDefaults";
import type {
  JackettSearchResult,
  QualityPresetId,
  StructuredFacetFilters,
  StructuredSearchParams,
} from "@/types/search";

interface HydrateUrlSearchStateHandlers {
  hasQueryParams: boolean;
  setSelectedIndexerFilters: (next: string[]) => void;
  setFilterInputState: (next: string) => void;
  setSortFieldState: (next: SortField) => void;
  setSortDirectionState: (next: SortDirection) => void;
  setQualityPresetState: (next: QualityPresetId) => void;
  setFacetFiltersState: (next: StructuredFacetFilters) => void;
  setStructuredParamsState: (next: StructuredSearchParams) => void;
}

/**
 * Lazily hydrates non-bootstrap URL query parameters (`fi`, `f`, `sort`, `dir`,
 * `qualityPreset`, `facets`, `structured`) only when `window.location.search` is
 * non-empty so `useUrlSearchState.ts` stays out of the cold-start landing bundle.
 * `indexers` and `cat` are parsed synchronously during bootstrap and are not
 * overwritten here.
 */
export function useHydrateUrlSearchState({
  hasQueryParams,
  setSelectedIndexerFilters,
  setFilterInputState,
  setSortFieldState,
  setSortDirectionState,
  setQualityPresetState,
  setFacetFiltersState,
  setStructuredParamsState,
}: HydrateUrlSearchStateHandlers) {
  useEffect(() => {
    if (!hasQueryParams || typeof window === "undefined") return;
    let cancelled = false;
    void import("@/hooks/useUrlSearchState").then(({ parseUrlSearchState }) => {
      if (cancelled) return;
      const p = parseUrlSearchState(window.location.search);
      if (p.fi.length > 0) setSelectedIndexerFilters(p.fi);
      if (p.f) setFilterInputState(p.f);
      setSortFieldState(p.sort);
      setSortDirectionState(p.dir);
      if (p.qualityPreset) setQualityPresetState(p.qualityPreset);
      setFacetFiltersState(p.facets);
      setStructuredParamsState(normalizeStructuredSearchParams(p.structured));
    });
    return () => {
      cancelled = true;
    };
  }, [
    hasQueryParams,
    setFacetFiltersState,
    setFilterInputState,
    setQualityPresetState,
    setSelectedIndexerFilters,
    setSortDirectionState,
    setSortFieldState,
    setStructuredParamsState,
  ]);
}

export function useShellFallbackActions(
  pipelineActionsRef: MutableRefObject<SearchPipelineHandle | null>
) {
  const handleCopyFallback = useCallback(
    (type: "magnet" | "source" | "infohash", content: string) => {
      if (pipelineActionsRef.current)
        pipelineActionsRef.current.handleCopy(type, content);
      else
        void import("@/lib/shellFallbackActions").then((m) =>
          m.copySingleFallback(type, content)
        );
    },
    [pipelineActionsRef]
  );

  const handleBulkCopyFallback = useCallback(
    (items: JackettSearchResult[]) => {
      if (pipelineActionsRef.current)
        pipelineActionsRef.current.handleBulkCopyMagnets(items);
      else
        void import("@/lib/shellFallbackActions").then((m) =>
          m.bulkCopyMagnetsFallback(items)
        );
    },
    [pipelineActionsRef]
  );

  const handleExportTxtFallback = useCallback(
    (items: JackettSearchResult[], filename = "jackett-magnets.txt") => {
      if (pipelineActionsRef.current)
        pipelineActionsRef.current.handleExportMagnetsTxt(items, filename);
      else
        void import("@/lib/shellFallbackActions").then((m) =>
          m.exportMagnetsTxtFallback(items, filename)
        );
    },
    [pipelineActionsRef]
  );

  return {
    handleCopyFallback,
    handleBulkCopyFallback,
    handleExportTxtFallback,
  };
}
