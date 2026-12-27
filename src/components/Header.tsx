import { type MouseEvent, type RefObject, memo } from "react";

import { Bookmark, DatabaseBackup, EyeOff, Home, Star } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useStudioActions, useStudioUi } from "@/contexts/StudioContext";
import type {
  SavedSearchRecipe,
  UpdateSavedSearchPatch,
} from "@/hooks/useSavedSearches";
import type { UrlSearchState } from "@/hooks/useUrlSearchState";
import type { WatchlistControllerState } from "@/hooks/useWatchlistAutoPolling";
import type {
  RecordSavedSearchCheckFn,
  RecordSavedSearchChecksBatchFn,
} from "@/hooks/useWatchlistBatchRunner";

import jackettLogo from "../assets/jackett-icon.png";
import {
  HeaderDownloadControls,
  type HeaderDownloadControlsProps,
} from "./HeaderDownloadControls";
import { SavedSearchesPopover } from "./SavedSearchesPopover";
import { ThemeToggle } from "./ThemeToggle";

interface HeaderSavedButtonProps {
  savedCount?: number | undefined;
  onOpenSaved?: (() => void) | undefined;
  savedButtonRef?: RefObject<HTMLButtonElement | null> | undefined;
}

const HeaderSavedButton = memo(function HeaderSavedButton({
  savedCount,
  onOpenSaved,
  savedButtonRef,
}: HeaderSavedButtonProps) {
  const studioUi = useStudioUi();
  const studioActions = useStudioActions();
  const onOpen = onOpenSaved ?? studioActions?.openSavedDrawer;
  if (!onOpen) return null;

  const count = savedCount ?? studioUi?.savedCount ?? 0;
  const buttonRef = savedButtonRef ?? studioUi?.savedButtonRef;

  return (
    <Button
      ref={buttonRef}
      type="button"
      variant="outline"
      size="sm"
      onClick={onOpen}
      className="relative h-9 px-3 rounded-full border-control-border bg-background hover:bg-primary/5 hover:border-control-border-primary gap-1.5 shadow-sm"
    >
      <Bookmark
        className={`h-4 w-4 ${count > 0 ? "text-primary fill-primary/20" : "text-muted-foreground"}`}
        aria-hidden="true"
      />
      <span className="sr-only sm:not-sr-only sm:inline text-xs font-semibold">
        Saved
      </span>
      <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold font-mono tabular-nums bg-badge-primary-soft text-badge-primary-soft-foreground border border-badge-primary-soft-border">
        {count}
      </span>
      <span className="sr-only"> torrents</span>
    </Button>
  );
});

interface HeaderProps extends HeaderDownloadControlsProps {
  onResetHome?: () => void;
  showHomeAction?: boolean;
  savedCount?: number;
  onOpenSaved?: () => void;
  savedButtonRef?: RefObject<HTMLButtonElement | null>;
  backupButtonRef?: RefObject<HTMLButtonElement | null>;
  savedSearches?: SavedSearchRecipe[];
  onApplySavedSearch?: (recipe: SavedSearchRecipe) => void;
  onUpdateSavedSearch?: (id: string, patch: UpdateSavedSearchPatch) => void;
  onDeleteSavedSearch?: (id: string) => void;
  onRecordSavedSearchCheck?: RecordSavedSearchCheckFn;
  onRecordSavedSearchChecksBatch?: RecordSavedSearchChecksBatchFn;
  watchlist?: WatchlistControllerState | undefined;
  onPrepareSavedSearches?: (() => void) | undefined;
  canUpdateCurrentFilters?: boolean;
  onGetCurrentSearchState?: () => UrlSearchState;
  onOpenBackup?: () => void;
  isIncognito?: boolean | undefined;
  onToggleIncognito?: (() => void) | undefined;
  incognitoButtonRef?: RefObject<HTMLButtonElement | null> | undefined;
}

export const Header = memo(function Header({
  onResetHome,
  showHomeAction = false,
  savedCount,
  onOpenSaved,
  savedButtonRef,
  downloadsButtonRef,
  backupButtonRef,
  savedSearches,
  onApplySavedSearch,
  onUpdateSavedSearch,
  onDeleteSavedSearch,
  onRecordSavedSearchCheck,
  onRecordSavedSearchChecksBatch,
  watchlist,
  onPrepareSavedSearches,
  canUpdateCurrentFilters,
  onGetCurrentSearchState,
  onOpenBackup,
  isIncognito = false,
  onToggleIncognito,
  incognitoButtonRef,
  downloadClients,
  activeDownloadClient,
  selectedDownloadClientId,
  onSelectDownloadClient,
  downloadCategory,
  onDownloadCategoryChange,
  downloadPaused,
  onDownloadPausedChange,
  downloadTags,
  onDownloadTagsChange,
  downloadSavePath,
  onDownloadSavePathChange,
  downloadRoutingRules,
  onSetDownloadRoutingRule,
  onClearAllDownloadRoutingRules,
  downloadClientsRefreshing,
  downloadClientsError,
  onRefreshDownloadClients,
  onOpenDownloadsQueue,
  downloadsActiveCount,
  downloadsTotalCount,
}: HeaderProps) {
  const studioUi = useStudioUi();
  const resolvedBackupRef = backupButtonRef ?? studioUi?.backupButtonRef;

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
              className="relative h-9 px-2.5 sm:px-3 rounded-full border-control-border bg-background hover:bg-primary/5 hover:border-control-border-primary gap-1.5 shadow-sm"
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
          <HeaderDownloadControls
            downloadsButtonRef={downloadsButtonRef}
            downloadClients={downloadClients}
            activeDownloadClient={activeDownloadClient}
            selectedDownloadClientId={selectedDownloadClientId}
            onSelectDownloadClient={onSelectDownloadClient}
            downloadCategory={downloadCategory}
            onDownloadCategoryChange={onDownloadCategoryChange}
            downloadPaused={downloadPaused}
            onDownloadPausedChange={onDownloadPausedChange}
            downloadTags={downloadTags}
            onDownloadTagsChange={onDownloadTagsChange}
            downloadSavePath={downloadSavePath}
            onDownloadSavePathChange={onDownloadSavePathChange}
            downloadRoutingRules={downloadRoutingRules}
            onSetDownloadRoutingRule={onSetDownloadRoutingRule}
            onClearAllDownloadRoutingRules={onClearAllDownloadRoutingRules}
            downloadClientsRefreshing={downloadClientsRefreshing}
            downloadClientsError={downloadClientsError}
            onRefreshDownloadClients={onRefreshDownloadClients}
            onOpenDownloadsQueue={onOpenDownloadsQueue}
            downloadsActiveCount={downloadsActiveCount}
            downloadsTotalCount={downloadsTotalCount}
          />
          {savedSearches && onApplySavedSearch && onDeleteSavedSearch && (
            <SavedSearchesPopover
              savedSearches={savedSearches}
              onApplySavedSearch={onApplySavedSearch}
              onUpdateSavedSearch={onUpdateSavedSearch}
              onDeleteSavedSearch={onDeleteSavedSearch}
              onRecordSavedSearchCheck={onRecordSavedSearchCheck}
              onRecordSavedSearchChecksBatch={onRecordSavedSearchChecksBatch}
              watchlist={watchlist}
              onPrepareSavedSearches={onPrepareSavedSearches}
              canUpdateCurrentFilters={canUpdateCurrentFilters}
              onGetCurrentSearchState={onGetCurrentSearchState}
            />
          )}
          <HeaderSavedButton
            savedCount={savedCount}
            onOpenSaved={onOpenSaved}
            savedButtonRef={savedButtonRef}
          />
          {onOpenBackup && (
            <Button
              ref={resolvedBackupRef}
              type="button"
              variant="outline"
              size="icon"
              onClick={onOpenBackup}
              aria-label="Backup and restore settings"
              title="Export or import JSON backup"
              className="h-9 w-9 rounded-full border-control-border bg-background hover:bg-primary/5 hover:border-control-border-primary shadow-sm"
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
            className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-control-border bg-background hover:bg-primary/5 hover:border-control-border-primary text-xs font-semibold text-foreground shadow-sm transition-colors"
          >
            <Star
              className="h-3.5 w-3.5 text-muted-foreground"
              aria-hidden="true"
            />
            <span>Star</span>
          </a>
          {onToggleIncognito && (
            <Button
              ref={incognitoButtonRef}
              type="button"
              variant={isIncognito ? "default" : "outline"}
              size="sm"
              aria-pressed={isIncognito}
              aria-label="Incognito mode"
              title={
                isIncognito
                  ? "Exit Incognito mode (Alt+Shift+I)"
                  : "Enable Incognito mode (Alt+Shift+I)"
              }
              onClick={onToggleIncognito}
              className={
                isIncognito
                  ? "h-9 px-2.5 sm:px-3 rounded-full border-primary bg-primary text-primary-foreground hover:bg-primary/90 gap-1.5 shadow-sm"
                  : "h-9 px-2.5 sm:px-3 rounded-full border-control-border bg-background hover:bg-primary/5 hover:border-control-border-primary gap-1.5 shadow-sm"
              }
            >
              <EyeOff
                className={`h-4 w-4 ${isIncognito ? "text-primary-foreground" : "text-muted-foreground"}`}
                aria-hidden="true"
              />
              <span className="sr-only sm:not-sr-only sm:inline text-xs font-semibold">
                Incognito
              </span>
            </Button>
          )}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
});
