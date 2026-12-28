import { FolderTree, Info } from "lucide-react";

import { TabsList, TabsTrigger } from "@/components/ui/tabs";

interface TorrentDetailsTabBarProps {
  activeTab: "overview" | "files";
  filesCount: number | null;
  onPrefetchFiles?: (() => void) | undefined;
}

export function TorrentDetailsTabBar({
  activeTab,
  filesCount,
  onPrefetchFiles,
}: TorrentDetailsTabBarProps) {
  const cls = (selected: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
      selected
        ? "bg-primary text-primary-foreground shadow-sm"
        : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
    }`;

  return (
    <TabsList
      aria-label="Torrent details sections"
      className="flex items-center gap-1.5 px-5 py-2 border-b border-border/50 bg-secondary/20"
    >
      <TabsTrigger value="overview" className={cls(activeTab === "overview")}>
        <Info className="h-3.5 w-3.5" aria-hidden="true" />
        Overview
      </TabsTrigger>
      <TabsTrigger
        value="files"
        className={cls(activeTab === "files")}
        onMouseEnter={onPrefetchFiles}
        onFocus={onPrefetchFiles}
      >
        <FolderTree className="h-3.5 w-3.5" aria-hidden="true" />
        Files
        {typeof filesCount === "number" && filesCount > 0 && (
          <span className="font-mono text-[10px] opacity-85">
            ({filesCount})
          </span>
        )}
      </TabsTrigger>
    </TabsList>
  );
}
