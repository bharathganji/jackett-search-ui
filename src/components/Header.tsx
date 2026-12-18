import {
  type MouseEvent,
  type RefObject,
  Suspense,
  lazy,
  memo,
  useEffect,
  useRef,
} from "react";

import {
  Activity,
  AlertCircle,
  Bookmark,
  DatabaseBackup,
  Home,
  RefreshCw,
  Star,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAnnouncer } from "@/hooks/useAnnouncer";
import type {
  SavedSearchRecipe,
  UpdateSavedSearchPatch,
} from "@/hooks/useSavedSearches";
import type { UrlSearchState } from "@/hooks/useUrlSearchState";
import type { DownloadClientInfo } from "@/lib/api";
import type {
  ClientRoutingRules,
  DownloadRoutingRule,
} from "@/lib/downloadRouting";

import jackettLogo from "../assets/jackett-icon.png";
import { SavedSearchesPopover } from "./SavedSearchesPopover";
import { ThemeToggle } from "./ThemeToggle";

const DownloadClientPopover = lazy(() =>
  import("./DownloadClientPopover").then((m) => ({
    default: m.DownloadClientPopover,
  }))
);

interface HeaderProps {
  onResetHome?: () => void;
  showHomeAction?: boolean;
  savedCount?: number;
  onOpenSaved?: () => void;
  savedButtonRef?: RefObject<HTMLButtonElement | null>;
  downloadsButtonRef?: RefObject<HTMLButtonElement | null>;
  backupButtonRef?: RefObject<HTMLButtonElement | null>;
  savedSearches?: SavedSearchRecipe[];
  onApplySavedSearch?: (recipe: SavedSearchRecipe) => void;
  onUpdateSavedSearch?: (id: string, patch: UpdateSavedSearchPatch) => void;
  onDeleteSavedSearch?: (id: string) => void;
  canUpdateCurrentFilters?: boolean;
  onGetCurrentSearchState?: () => UrlSearchState;
  onOpenBackup?: () => void;
  downloadClients?: DownloadClientInfo[];
  activeDownloadClient?: DownloadClientInfo | null;
  selectedDownloadClientId?: string;
  onSelectDownloadClient?: (clientId: string) => void;
  downloadCategory?: string;
  onDownloadCategoryChange?: (category: string) => void;
  downloadPaused?: boolean;
  onDownloadPausedChange?: (paused: boolean) => void;
  downloadTags?: string[];
  onDownloadTagsChange?: (tags: string[]) => void;
  downloadSavePath?: string;
  onDownloadSavePathChange?: (savePath: string) => void;
  downloadRoutingRules?: ClientRoutingRules;
  onSetDownloadRoutingRule?: (
    parentGroupId: number,
    rule: DownloadRoutingRule | null
  ) => void;
  onClearAllDownloadRoutingRules?: () => void;
  downloadClientsRefreshing?: boolean;
  downloadClientsError?: string | null;
  onRefreshDownloadClients?: () => Promise<boolean> | void;
  onOpenDownloadsQueue?: (() => void) | undefined;
  downloadsActiveCount?: number;
  downloadsTotalCount?: number;
}

export const Header = memo(function Header({
  onResetHome,
  showHomeAction = false,
  savedCount = 0,
  onOpenSaved,
  savedButtonRef,
  downloadsButtonRef,
  backupButtonRef,
  savedSearches,
  onApplySavedSearch,
  onUpdateSavedSearch,
  onDeleteSavedSearch,
  canUpdateCurrentFilters,
  onGetCurrentSearchState,
  onOpenBackup,
  downloadClients = [],
  activeDownloadClient = null,
  selectedDownloadClientId = "",
  onSelectDownloadClient,
  downloadCategory = "",
  onDownloadCategoryChange,
  downloadPaused = false,
  onDownloadPausedChange,
  downloadTags = [],
  onDownloadTagsChange,
  downloadSavePath = "",
  onDownloadSavePathChange,
  downloadRoutingRules,
  onSetDownloadRoutingRule,
  onClearAllDownloadRoutingRules,
  downloadClientsRefreshing = false,
  downloadClientsError = null,
  onRefreshDownloadClients,
  onOpenDownloadsQueue,
  downloadsActiveCount = 0,
  downloadsTotalCount = 0,
}: HeaderProps) {
  const { announceAssertive } = useAnnouncer();
  const lastAnnouncedClientErrorRef = useRef<string | null>(null);

  useEffect(() => {
    if (
      !activeDownloadClient &&
      downloadClientsError &&
      downloadClientsError !== lastAnnouncedClientErrorRef.current
    ) {
      lastAnnouncedClientErrorRef.current = downloadClientsError;
      announceAssertive(
        `Unable to load download clients: ${downloadClientsError}`
      );
    } else if (!downloadClientsError) {
      lastAnnouncedClientErrorRef.current = null;
    }
  }, [activeDownloadClient, announceAssertive, downloadClientsError]);

  const handleHomeLinkClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (
      !onResetHome ||
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    ) {
      return;
    }
    e.preventDefault();
    onResetHome();
  };

  return (
    <header className="flex flex-col gap-6 sm:gap-8">
      {/* Main header row */}
      <div className="flex flex-wrap items-center justify-between max-w-5xl mx-auto w-full px-1 sm:px-2 gap-x-4 gap-y-2.5">
        <div className="flex items-center shrink-0">
          <a
            href="/"
            onClick={handleHomeLinkClick}
            className="relative inline-flex gap-3 sm:gap-4 items-center min-w-0 max-w-full group rounded-xl py-1 pr-2 -ml-1 pl-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <div className="relative shrink-0">
              <div
                aria-hidden="true"
                className="absolute -inset-2 bg-primary/30 rounded-full blur-md opacity-40 group-hover:opacity-70 transition duration-500"
              ></div>
              <img
                src={jackettLogo}
                alt=""
                aria-hidden="true"
                className="relative w-12 h-12 rounded-full flex-shrink-0 dark:invert transition-all duration-500 group-hover:scale-110 group-hover:-rotate-12 drop-shadow-md"
              />
            </div>
            <div className="flex flex-col justify-center">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground/90 group-hover:text-primary transition-colors duration-300 drop-shadow-sm whitespace-nowrap">
                Jackett Search
              </h1>
              <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.18em] text-muted-foreground font-semibold mt-0.5 whitespace-nowrap">
                Enhanced Torrent Search
              </p>
            </div>
            <span className="sr-only"> return to homepage</span>
          </a>
        </div>

        {/* Secondary info row */}
        <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          {showHomeAction && onResetHome && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onResetHome}
              className="relative h-9 px-2.5 sm:px-3 rounded-full border-border/80 bg-background hover:bg-primary/5 hover:border-primary/50 gap-1.5 shadow-sm"
            >
              <Home
                className="h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="sr-only sm:not-sr-only sm:inline text-xs font-semibold">
                Home
              </span>
            </Button>
          )}
          {!activeDownloadClient &&
            downloadClientsError &&
            onRefreshDownloadClients && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={downloadClientsRefreshing}
                onClick={() => void onRefreshDownloadClients()}
                title={downloadClientsError}
                className="relative h-9 px-3 rounded-full border-destructive/50 bg-destructive/5 text-destructive hover:bg-destructive/10 gap-1.5 shadow-sm"
              >
                {downloadClientsRefreshing ? (
                  <RefreshCw
                    className="h-3.5 w-3.5 animate-spin shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertCircle
                    className="h-3.5 w-3.5 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span className="text-xs font-semibold">Retry clients</span>
              </Button>
            )}
          {activeDownloadClient &&
            onSelectDownloadClient &&
            onDownloadCategoryChange &&
            onDownloadPausedChange && (
              <>
                <Suspense fallback={null}>
                  <DownloadClientPopover
                    clients={downloadClients}
                    activeClient={activeDownloadClient}
                    selectedClientId={selectedDownloadClientId}
                    onSelectClient={onSelectDownloadClient}
                    category={downloadCategory}
                    onCategoryChange={onDownloadCategoryChange}
                    paused={downloadPaused}
                    onPausedChange={onDownloadPausedChange}
                    tags={downloadTags}
                    onTagsChange={onDownloadTagsChange}
                    savePath={downloadSavePath}
                    onSavePathChange={onDownloadSavePathChange}
                    routingRules={downloadRoutingRules}
                    onSetRoutingRule={onSetDownloadRoutingRule}
                    onClearAllRoutingRules={onClearAllDownloadRoutingRules}
                    refreshing={downloadClientsRefreshing}
                    error={downloadClientsError}
                    onRefresh={onRefreshDownloadClients}
                  />
                </Suspense>
                {onOpenDownloadsQueue && (
                  <Button
                    ref={downloadsButtonRef}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onOpenDownloadsQueue}
                    className="relative h-9 px-3 rounded-full border-border/80 bg-background hover:bg-primary/5 hover:border-primary/50 gap-1.5 shadow-sm"
                  >
                    <Activity
                      className={`h-4 w-4 ${downloadsActiveCount > 0 ? "text-primary" : "text-muted-foreground"}`}
                      aria-hidden="true"
                    />
                    <span className="sr-only lg:not-sr-only lg:inline text-xs font-semibold">
                      Queue
                    </span>
                    {downloadsTotalCount > 0 && (
                      <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold font-mono tabular-nums bg-primary/10 text-primary">
                        {downloadsActiveCount > 0
                          ? downloadsActiveCount
                          : downloadsTotalCount}
                      </span>
                    )}
                    <span className="sr-only">
                      {downloadsTotalCount > 0
                        ? ` downloads, ${downloadsActiveCount} active, ${downloadsTotalCount} total`
                        : " downloads"}
                    </span>
                  </Button>
                )}
              </>
            )}
          {savedSearches && onApplySavedSearch && onDeleteSavedSearch && (
            <SavedSearchesPopover
              savedSearches={savedSearches}
              onApplySavedSearch={onApplySavedSearch}
              onUpdateSavedSearch={onUpdateSavedSearch}
              onDeleteSavedSearch={onDeleteSavedSearch}
              canUpdateCurrentFilters={canUpdateCurrentFilters}
              onGetCurrentSearchState={onGetCurrentSearchState}
            />
          )}
          {onOpenSaved && (
            <Button
              ref={savedButtonRef}
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenSaved}
              className="relative h-9 px-3 rounded-full border-border/80 bg-background hover:bg-primary/5 hover:border-primary/50 gap-1.5 shadow-sm"
            >
              <Bookmark
                className={`h-4 w-4 ${savedCount > 0 ? "text-primary fill-primary/20" : "text-muted-foreground"}`}
                aria-hidden="true"
              />
              <span className="sr-only sm:not-sr-only sm:inline text-xs font-semibold">
                Saved
              </span>
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold font-mono tabular-nums bg-primary/10 text-primary">
                {savedCount}
              </span>
              <span className="sr-only"> torrents</span>
            </Button>
          )}
          {onOpenBackup && (
            <Button
              ref={backupButtonRef}
              type="button"
              variant="outline"
              size="icon"
              onClick={onOpenBackup}
              aria-label="Backup and restore settings"
              title="Export or import JSON backup"
              className="h-9 w-9 rounded-full border-border/80 bg-background hover:bg-primary/5 hover:border-primary/50 shadow-sm"
            >
              <DatabaseBackup
                className="h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
            </Button>
          )}
          <a
            href="https://github.com/bharathganji/jackett-search-ui"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Star bharathganji/jackett-search-ui on GitHub"
            className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-border/80 bg-background hover:bg-primary/5 hover:border-primary/50 text-xs font-semibold text-foreground shadow-sm transition-colors"
          >
            <Star
              className="h-3.5 w-3.5 text-muted-foreground"
              aria-hidden="true"
            />
            <span>Star</span>
          </a>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
});
