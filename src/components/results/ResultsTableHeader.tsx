import { useEffect, useRef } from "react";

import type { JackettSearchResult } from "@/types/search";

interface ResultsTableHeaderProps {
  sortField: keyof JackettSearchResult;
  sortDirection: "asc" | "desc";
  onSort: (field: keyof JackettSearchResult) => void;
  allSelected?: boolean;
  someSelected?: boolean;
  onToggleSelectAll?: () => void;
}

export function ResultsTableHeader({
  sortField,
  sortDirection,
  onSort,
  allSelected = false,
  someSelected = false,
  onToggleSelectAll,
}: ResultsTableHeaderProps) {
  const selectAllRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected && !allSelected;
    }
  }, [allSelected, someSelected]);

  const getAriaSort = (
    field: keyof JackettSearchResult
  ): "ascending" | "descending" | "none" => {
    if (sortField !== field) return "none";
    return sortDirection === "asc" ? "ascending" : "descending";
  };

  return (
    <tr className="bg-secondary border-b border-border/40 font-bold text-xs uppercase tracking-wider text-muted-foreground shadow-sm">
      <th
        scope="col"
        className="w-[44px] py-3.5 pl-4 pr-1 text-center bg-secondary"
      >
        <input
          ref={selectAllRef}
          type="checkbox"
          checked={allSelected}
          onChange={() => onToggleSelectAll?.()}
          aria-label={
            allSelected
              ? "Deselect all visible results"
              : "Select all visible results"
          }
          className="h-4 w-4 rounded border-2 border-muted-foreground/80 accent-primary cursor-pointer align-middle"
        />
      </th>
      <th
        scope="col"
        aria-sort={getAriaSort("Title")}
        className="w-[39%] py-3.5 pl-2 pr-2 text-left bg-secondary"
      >
        <button
          type="button"
          onClick={() => onSort("Title")}
          className="inline-flex items-center gap-1 font-bold uppercase tracking-wider hover:text-primary transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span>Title</span>
          {sortField === "Title" && (
            <span aria-hidden="true">
              {sortDirection === "asc" ? "↑" : "↓"}
            </span>
          )}
        </button>
      </th>
      <th
        scope="col"
        colSpan={2}
        aria-sort={getAriaSort("Seeders")}
        className="w-[15%] py-3.5 px-2 text-center bg-secondary"
      >
        <button
          type="button"
          onClick={() => onSort("Seeders")}
          aria-label="Seeds · Leechers, sort by seeds"
          className="inline-flex items-center justify-center gap-1 font-bold uppercase tracking-wider hover:text-primary transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span>Seeds · Leechers</span>
          {sortField === "Seeders" && (
            <span aria-hidden="true">
              {sortDirection === "asc" ? "↑" : "↓"}
            </span>
          )}
        </button>
      </th>
      <th
        scope="col"
        aria-sort={getAriaSort("Size")}
        className="w-[12%] py-3.5 px-2 text-center bg-secondary"
      >
        <button
          type="button"
          onClick={() => onSort("Size")}
          className="inline-flex items-center justify-center gap-1 font-bold uppercase tracking-wider hover:text-primary transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span>Size</span>
          {sortField === "Size" && (
            <span aria-hidden="true">
              {sortDirection === "asc" ? "↑" : "↓"}
            </span>
          )}
        </button>
      </th>
      <th scope="col" className="w-[13%] py-3.5 px-2 text-center bg-secondary">
        Actions
      </th>
      <th scope="col" className="w-[7%] py-3.5 px-2 text-center bg-secondary">
        Link
      </th>
      <th
        scope="col"
        aria-sort={getAriaSort("IndexerId")}
        className="w-[10%] py-3.5 pl-2 pr-4 text-right bg-secondary"
      >
        <button
          type="button"
          onClick={() => onSort("IndexerId")}
          className="inline-flex items-center justify-end gap-1 font-bold uppercase tracking-wider hover:text-primary transition-colors rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span>Indexer</span>
          {sortField === "IndexerId" && (
            <span aria-hidden="true">
              {sortDirection === "asc" ? "↑" : "↓"}
            </span>
          )}
        </button>
      </th>
    </tr>
  );
}
