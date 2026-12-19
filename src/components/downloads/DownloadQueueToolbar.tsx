import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { QueueFilterTab, QueueSortKey } from "@/lib/downloadQueueUtils";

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
}

export function DownloadQueueToolbar({
  tabs,
  activeTab,
  queueSearch,
  sortKey,
  onQueueSearchChange,
  onSortKeyChange,
}: DownloadQueueToolbarProps) {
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
    </>
  );
}
