import { type KeyboardEvent, type MutableRefObject } from "react";

import type { QueueFilterTab, QueueSortKey } from "@/lib/downloadQueueUtils";

interface QueueTabItem {
  id: QueueFilterTab;
  label: string;
  count: number;
}

interface DownloadQueueToolbarProps {
  tabs: QueueTabItem[];
  activeTab: QueueFilterTab;
  tabsPrefix: string;
  panelId: string;
  tabRefs: MutableRefObject<Record<QueueFilterTab, HTMLButtonElement | null>>;
  queueSearch: string;
  sortKey: QueueSortKey;
  onSelectTab: (tab: QueueFilterTab) => void;
  onTabKeyDown: (e: KeyboardEvent<HTMLButtonElement>, index: number) => void;
  onQueueSearchChange: (value: string) => void;
  onSortKeyChange: (value: QueueSortKey) => void;
}

export function DownloadQueueToolbar({
  tabs,
  activeTab,
  tabsPrefix,
  panelId,
  tabRefs,
  queueSearch,
  sortKey,
  onSelectTab,
  onTabKeyDown,
  onQueueSearchChange,
  onSortKeyChange,
}: DownloadQueueToolbarProps) {
  return (
    <>
      <div
        role="tablist"
        aria-label="Filter download queue"
        className="flex items-center gap-1.5 px-5 py-2.5 border-b border-border/50 bg-secondary/20 overflow-x-auto"
      >
        {tabs.map((tab, index) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              id={`${tabsPrefix}-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              onClick={() => onSelectTab(tab.id)}
              onKeyDown={(e) => onTabKeyDown(e, index)}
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
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2 px-5 py-2 border-b border-border/50 bg-background">
        <input
          type="search"
          value={queueSearch}
          onChange={(e) => onQueueSearchChange(e.target.value)}
          placeholder="Filter queue by name, category, tag..."
          aria-label="Filter download queue by name"
          className="flex-1 min-w-0 h-8 rounded-lg border border-border/70 bg-secondary/20 px-2.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
        <select
          aria-label="Sort download queue"
          value={sortKey}
          onChange={(e) => onSortKeyChange(e.target.value as QueueSortKey)}
          className="h-8 rounded-lg border border-border/70 bg-secondary/20 px-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
        >
          <option value="added_desc">Added (Newest)</option>
          <option value="progress_desc">Progress</option>
          <option value="speed_desc">Speed</option>
          <option value="size_desc">Size</option>
          <option value="ratio_desc">Ratio</option>
          <option value="name_asc">Name (A-Z)</option>
        </select>
      </div>
    </>
  );
}
