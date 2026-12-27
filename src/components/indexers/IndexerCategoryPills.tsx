import { useId } from "react";

export interface CategoryGroupCount {
  group: string;
  count: number;
}

export interface IndexerCategoryPillsProps {
  categoryGroups: CategoryGroupCount[];
  selectedCategory: string | null;
  onSelectCategory: (category: string | null) => void;
}

export function IndexerCategoryPills({
  categoryGroups,
  selectedCategory,
  onSelectCategory,
}: IndexerCategoryPillsProps) {
  const categoryFilterLabelId = useId();

  if (categoryGroups.length === 0) return null;

  return (
    <div className="space-y-2">
      <span
        id={categoryFilterLabelId}
        className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
      >
        Filter websites by category:
      </span>
      <div
        role="group"
        aria-labelledby={categoryFilterLabelId}
        className="flex flex-wrap gap-1.5"
      >
        <button
          type="button"
          aria-pressed={selectedCategory === null}
          onClick={() => onSelectCategory(null)}
          className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
            selectedCategory === null
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-secondary/40 text-foreground/80 border-control-border hover:border-control-border-primary hover:bg-primary/5"
          }`}
        >
          All Categories
        </button>
        {categoryGroups.map(({ group, count }) => {
          const isActive = selectedCategory === group;
          return (
            <button
              key={group}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectCategory(isActive ? null : group)}
              className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                isActive
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-secondary/40 text-foreground/80 border-control-border hover:border-control-border-primary hover:bg-primary/5"
              }`}
            >
              {group} ({count})
            </button>
          );
        })}
      </div>
    </div>
  );
}
