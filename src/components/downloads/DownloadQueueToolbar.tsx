import { useId } from "react";

import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  QUEUE_CATEGORY_UNCATEGORIZED,
  QUEUE_TAG_UNTAGGED,
  type QueueFilterTab,
  type QueueSortKey,
} from "@/lib/downloadQueueUtils";

interface QueueTabItem {
  id: QueueFilterTab;
  label: string;
  count: number;
}

interface DownloadQueueToolbarProps {
  tabs: QueueTabItem[];
  activeTab: QueueFilterTab;
  queueSearch: string;
  sortKey: QueueSortKey;
  onQueueSearchChange: (value: string) => void;
  onSortKeyChange: (value: QueueSortKey) => void;
  supportsCategories?: boolean | undefined;
  supportsTags?: boolean | undefined;
  tagLabel?: string | undefined;
  categories?: readonly string[] | undefined;
  tags?: readonly string[] | undefined;
  selectedCategory?: string | undefined;
  selectedTag?: string | undefined;
  onCategoryChange?: ((value: string) => void) | undefined;
  onTagChange?: ((value: string) => void) | undefined;
}

export function DownloadQueueToolbar({
  tabs,
  activeTab,
  queueSearch,
  sortKey,
  onQueueSearchChange,
  onSortKeyChange,
  supportsCategories = false,
  supportsTags = false,
  tagLabel = "Tags",
  categories = [],
  tags = [],
  selectedCategory = "",
  selectedTag = "",
  onCategoryChange,
  onTagChange,
}: DownloadQueueToolbarProps) {
  const categorySelectId = useId();
  const tagSelectId = useId();
  const showStructuredFilters =
    (supportsCategories && Boolean(onCategoryChange)) ||
    (supportsTags && Boolean(onTagChange));
  const isLabels = tagLabel.toLowerCase() === "labels";

  return (
    <>
      <TabsList
        aria-label="Filter download queue"
        className="flex items-center gap-1.5 px-5 py-2.5 border-b border-border/50 bg-secondary/20 overflow-x-auto"
      >
        {tabs.map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                selected
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
              }`}
            >
              <span>{tab.label}</span>
              <span className="font-mono tabular-nums text-[10px] opacity-85">
                {tab.count}
              </span>
            </TabsTrigger>
          );
        })}
      </TabsList>

      <div className="flex items-center gap-2 px-5 py-2 border-b border-border/50 bg-background">
        <Input
          type="search"
          size="sm"
          value={queueSearch}
          onChange={(e) => onQueueSearchChange(e.target.value)}
          placeholder="Filter queue by name, category, tag..."
          aria-label="Filter download queue by name"
          className="flex-1 min-w-0 bg-secondary/20 border-border/70"
        />
        <Select
          size="sm"
          aria-label="Sort download queue"
          value={sortKey}
          onChange={(e) => onSortKeyChange(e.target.value as QueueSortKey)}
          className="border-border/70 bg-secondary/20"
        >
          <option value="added_desc">Added (Newest)</option>
          <option value="progress_desc">Progress</option>
          <option value="speed_desc">Speed</option>
          <option value="size_desc">Size</option>
          <option value="ratio_desc">Ratio</option>
          <option value="name_asc">Name (A-Z)</option>
        </Select>
      </div>

      {showStructuredFilters && (
        <div
          className={`grid gap-2 px-5 py-2 border-b border-border/50 bg-secondary/10 ${
            supportsCategories && supportsTags ? "grid-cols-2" : "grid-cols-1"
          }`}
        >
          {supportsCategories && onCategoryChange && (
            <div className="flex flex-col gap-1 min-w-0">
              <label
                htmlFor={categorySelectId}
                className="text-[11px] font-semibold text-muted-foreground"
              >
                Category
              </label>
              <Select
                id={categorySelectId}
                size="sm"
                aria-label="Filter download queue by category"
                value={selectedCategory}
                onChange={(e) => onCategoryChange(e.target.value)}
                className="w-full min-w-0 border-border/70 bg-background"
              >
                <option value="">All categories</option>
                <option value={QUEUE_CATEGORY_UNCATEGORIZED}>
                  Uncategorized
                </option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </Select>
            </div>
          )}

          {supportsTags && onTagChange && (
            <div className="flex flex-col gap-1 min-w-0">
              <label
                htmlFor={tagSelectId}
                className="text-[11px] font-semibold text-muted-foreground"
              >
                {tagLabel}
              </label>
              <Select
                id={tagSelectId}
                size="sm"
                aria-label={
                  isLabels
                    ? "Filter download queue by label"
                    : "Filter download queue by tag"
                }
                value={selectedTag}
                onChange={(e) => onTagChange(e.target.value)}
                className="w-full min-w-0 border-border/70 bg-background"
              >
                <option value="">{isLabels ? "All labels" : "All tags"}</option>
                <option value={QUEUE_TAG_UNTAGGED}>Untagged</option>
                {tags.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>
      )}
    </>
  );
}
