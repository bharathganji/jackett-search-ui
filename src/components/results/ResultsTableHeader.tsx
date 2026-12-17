import type { JackettSearchResult } from "@/types/search";

interface ResultsTableHeaderProps {
  sortField: keyof JackettSearchResult;
  sortDirection: "asc" | "desc";
  onSort: (field: keyof JackettSearchResult) => void;
}

export function ResultsTableHeader({
  sortField,
  sortDirection,
  onSort,
}: ResultsTableHeaderProps) {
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
        aria-sort={getAriaSort("Title")}
        className="w-[41.67%] py-3.5 pl-4 pr-2 text-left bg-secondary"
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
        className="w-[16.67%] py-3.5 px-2 text-center bg-secondary"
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
        className="w-[16.67%] py-3.5 px-2 text-center bg-secondary"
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
      <th
        scope="col"
        className="w-[8.33%] py-3.5 px-2 text-center bg-secondary"
      >
        Actions
      </th>
      <th
        scope="col"
        className="w-[8.33%] py-3.5 px-2 text-center bg-secondary"
      >
        Link
      </th>
      <th
        scope="col"
        aria-sort={getAriaSort("IndexerId")}
        className="w-[8.33%] py-3.5 pl-2 pr-4 text-right bg-secondary"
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
