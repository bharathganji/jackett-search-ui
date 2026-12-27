export interface SavedSearchFilterChipsProps {
  collections: string[];
  allTags: string[];
  selectedCollection: string | null;
  selectedTag: string | null;
  unseenOnly?: boolean | undefined;
  unseenRecipeCount?: number | undefined;
  onSelectCollection: (collection: string | null) => void;
  onSelectTag: (tag: string | null) => void;
  onToggleUnseenOnly?: (() => void) | undefined;
}

export function SavedSearchFilterChips({
  collections,
  allTags,
  selectedCollection,
  selectedTag,
  unseenOnly = false,
  unseenRecipeCount = 0,
  onSelectCollection,
  onSelectTag,
  onToggleUnseenOnly,
}: SavedSearchFilterChipsProps) {
  const showUnseenChip =
    Boolean(onToggleUnseenOnly) && (unseenRecipeCount > 0 || unseenOnly);

  return (
    <>
      {(collections.length > 0 || showUnseenChip) && (
        <div
          role="group"
          aria-label="Filter saved searches by collection"
          className="flex flex-wrap items-center gap-1"
        >
          {showUnseenChip && onToggleUnseenOnly && (
            <button
              type="button"
              aria-pressed={unseenOnly}
              onClick={onToggleUnseenOnly}
              className={`inline-flex items-center justify-center min-h-6 min-w-6 rounded-full px-2 py-0.5 text-[10px] font-semibold border transition-colors ${
                unseenOnly
                  ? "bg-badge-success-soft text-badge-success-soft-foreground border-badge-success-soft-border"
                  : "bg-background text-muted-foreground border-control-border hover:text-foreground"
              }`}
            >
              Unseen only
              {unseenRecipeCount > 0 ? ` (${unseenRecipeCount})` : ""}
            </button>
          )}
          {collections.length > 0 && (
            <>
              <button
                type="button"
                aria-pressed={selectedCollection === null}
                onClick={() => onSelectCollection(null)}
                className={`inline-flex items-center justify-center min-h-6 min-w-6 rounded-full px-2 py-0.5 text-[10px] font-semibold border transition-colors ${
                  selectedCollection === null
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground border-control-border"
                }`}
              >
                All
              </button>
              {collections.map((col) => (
                <button
                  key={col}
                  type="button"
                  aria-pressed={selectedCollection === col}
                  onClick={() =>
                    onSelectCollection(selectedCollection === col ? null : col)
                  }
                  className={`inline-flex items-center justify-center min-h-6 min-w-6 rounded-full px-2 py-0.5 text-[10px] font-semibold border transition-colors ${
                    selectedCollection === col
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background text-muted-foreground border-control-border"
                  }`}
                >
                  {col}
                </button>
              ))}
            </>
          )}
        </div>
      )}
      {allTags.length > 0 && (
        <div
          role="group"
          aria-label="Filter saved searches by tag"
          className="flex flex-wrap items-center gap-1"
        >
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              aria-pressed={selectedTag === tag}
              onClick={() => onSelectTag(selectedTag === tag ? null : tag)}
              className={`inline-flex items-center justify-center min-h-6 min-w-6 rounded-full px-2 py-0.5 text-[10px] font-medium border transition-colors ${
                selectedTag === tag
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-secondary/60 text-muted-foreground border-control-border hover:text-foreground"
              }`}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
