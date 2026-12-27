import { memo } from "react";

export interface IndexerTagFilterBarProps {
  tagCounts: Array<{ tag: string; count: number }>;
  selectedTag: string | null;
  onSelectTag: (tag: string | null) => void;
}

export const IndexerTagFilterBar = memo(function IndexerTagFilterBar({
  tagCounts,
  selectedTag,
  onSelectTag,
}: IndexerTagFilterBarProps) {
  if (tagCounts.length === 0) return null;

  return (
    <div className="space-y-1.5">
      <span className="text-xs font-medium text-muted-foreground">
        Filter by Jackett tag:
      </span>
      <div
        role="group"
        aria-label="Filter indexers by Jackett tag"
        className="flex flex-wrap gap-1.5"
      >
        <button
          type="button"
          aria-pressed={selectedTag === null}
          onClick={() => onSelectTag(null)}
          className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            selectedTag === null
              ? "bg-primary text-primary-foreground border-primary shadow-sm"
              : "bg-secondary/40 text-foreground/80 border-control-border hover:border-control-border-primary hover:bg-primary/5"
          }`}
        >
          All Tags
        </button>
        {tagCounts.map(({ tag, count }) => {
          const active = selectedTag === tag;
          return (
            <button
              key={tag}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectTag(active ? null : tag)}
              className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                active
                  ? "bg-primary text-primary-foreground border-primary shadow-sm"
                  : "bg-secondary/40 text-foreground/80 border-control-border hover:border-control-border-primary hover:bg-primary/5"
              }`}
            >
              {tag} ({count})
            </button>
          );
        })}
      </div>
    </div>
  );
});
