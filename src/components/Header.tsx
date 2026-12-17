import { type RefObject, memo } from "react";

import { Bookmark } from "lucide-react";
import GitHubButton from "react-github-btn";

import { Button } from "@/components/ui/button";
import type { DownloadClientInfo } from "@/lib/api";

import jackettLogo from "../assets/jackett-icon.png";
import { DownloadClientPopover } from "./DownloadClientPopover";
import { ThemeToggle } from "./ThemeToggle";

interface HeaderProps {
  savedCount?: number;
  onOpenSaved?: () => void;
  savedButtonRef?: RefObject<HTMLButtonElement | null>;
  downloadClients?: DownloadClientInfo[];
  activeDownloadClient?: DownloadClientInfo | null;
  selectedDownloadClientId?: string;
  onSelectDownloadClient?: (clientId: string) => void;
  downloadCategory?: string;
  onDownloadCategoryChange?: (category: string) => void;
  downloadPaused?: boolean;
  onDownloadPausedChange?: (paused: boolean) => void;
}

export const Header = memo(function Header({
  savedCount = 0,
  onOpenSaved,
  savedButtonRef,
  downloadClients = [],
  activeDownloadClient = null,
  selectedDownloadClientId = "",
  onSelectDownloadClient,
  downloadCategory = "",
  onDownloadCategoryChange,
  downloadPaused = false,
  onDownloadPausedChange,
}: HeaderProps) {
  return (
    <header className="flex flex-col gap-6 sm:gap-8">
      {/* Main header row */}
      <div className="flex items-center justify-between max-w-5xl mx-auto w-full px-2 gap-3">
        <div className="flex gap-3 sm:gap-4 items-center min-w-0 flex-1 group cursor-default">
          <div className="relative">
            <div
              aria-hidden="true"
              className="absolute -inset-2 bg-primary/30 rounded-full blur-md opacity-40 group-hover:opacity-70 transition duration-500"
            ></div>
            <img
              src={jackettLogo}
              alt="jackett logo"
              className="relative w-12 h-12 rounded-full flex-shrink-0 dark:invert transition-all duration-500 group-hover:scale-110 group-hover:-rotate-12 drop-shadow-md"
            />
          </div>
          <div className="flex flex-col justify-center min-w-0">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground/90 transition-all duration-300 drop-shadow-sm truncate">
              Jackett Search
            </h1>
            <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground font-semibold mt-0.5 truncate">
              Enhanced Torrent Search
            </p>
          </div>
        </div>

        {/* Secondary info row */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {activeDownloadClient &&
            onSelectDownloadClient &&
            onDownloadCategoryChange &&
            onDownloadPausedChange && (
              <DownloadClientPopover
                clients={downloadClients}
                activeClient={activeDownloadClient}
                selectedClientId={selectedDownloadClientId}
                onSelectClient={onSelectDownloadClient}
                category={downloadCategory}
                onCategoryChange={onDownloadCategoryChange}
                paused={downloadPaused}
                onPausedChange={onDownloadPausedChange}
              />
            )}
          {onOpenSaved && (
            <Button
              ref={savedButtonRef}
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenSaved}
              aria-label={`Open saved torrents (${savedCount})`}
              className="h-9 px-3 rounded-full border-border/80 bg-background hover:bg-primary/5 hover:border-primary/50 gap-1.5 shadow-sm"
            >
              <Bookmark
                className={`h-4 w-4 ${savedCount > 0 ? "text-primary fill-primary/20" : "text-muted-foreground"}`}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold hidden sm:inline">
                Saved
              </span>
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold font-mono tabular-nums bg-primary/10 text-primary">
                {savedCount}
              </span>
            </Button>
          )}
          <div className="hidden sm:block transition-all duration-300 hover:scale-105 opacity-80 hover:opacity-100">
            <GitHubButton
              href="https://github.com/bharathganji/jackett-search-ui"
              data-color-scheme="no-preference: light; light: light; dark: dark;"
              data-icon="octicon-star"
              data-size="small"
              data-show-count="true"
              aria-label="Star bharathganji/jackett-search-ui on GitHub"
            >
              Star
            </GitHubButton>
          </div>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
});
