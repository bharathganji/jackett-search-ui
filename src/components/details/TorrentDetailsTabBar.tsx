import { type KeyboardEvent, type RefObject } from "react";

import { FolderTree, Info } from "lucide-react";

interface TorrentDetailsTabBarProps {
  activeTab: "overview" | "files";
  tabsPrefix: string;
  filesCount: number | null;
  overviewTabRef: RefObject<HTMLButtonElement | null>;
  filesTabRef: RefObject<HTMLButtonElement | null>;
  onSelectTab: (tab: "overview" | "files") => void;
  onTabKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
}

export function TorrentDetailsTabBar({
  activeTab,
  tabsPrefix,
  filesCount,
  overviewTabRef,
  filesTabRef,
  onSelectTab,
  onTabKeyDown,
}: TorrentDetailsTabBarProps) {
  const cls = (selected: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
      selected
        ? "bg-primary text-primary-foreground shadow-sm"
        : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
    }`;

  return (
    <div
      role="tablist"
      aria-label="Torrent details sections"
      className="flex items-center gap-1.5 px-5 py-2 border-b border-border/50 bg-secondary/20"
    >
      <button
        ref={overviewTabRef}
        id={`${tabsPrefix}-tab-overview`}
        type="button"
        role="tab"
        aria-selected={activeTab === "overview"}
        aria-controls={`${tabsPrefix}-panel-overview`}
        tabIndex={activeTab === "overview" ? 0 : -1}
        onClick={() => onSelectTab("overview")}
        onKeyDown={onTabKeyDown}
        className={cls(activeTab === "overview")}
      >
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
        Overview
      </button>
      <button
        ref={filesTabRef}
        id={`${tabsPrefix}-tab-files`}
        type="button"
        role="tab"
        aria-selected={activeTab === "files"}
        aria-controls={`${tabsPrefix}-panel-files`}
        tabIndex={activeTab === "files" ? 0 : -1}
        onClick={() => onSelectTab("files")}
        onKeyDown={onTabKeyDown}
        className={cls(activeTab === "files")}
      >
        <FolderTree className="h-3.5 w-3.5" aria-hidden="true" />
        Files
        {typeof filesCount === "number" && filesCount > 0 && (
          <span className="font-mono text-[10px] opacity-85">
            ({filesCount})
          </span>
        )}
      </button>
    </div>
  );
}
