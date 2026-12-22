import {
  memo,
  useCallback,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
} from "react";

import { Eye, RotateCcw, Trash2 } from "lucide-react";
import { Virtuoso } from "react-virtuoso";

import { Button } from "@/components/ui/button";
import { InlineConfirmAction } from "@/components/ui/inline-confirm-action";
import { Input } from "@/components/ui/input";
import { LiveStatusRegion } from "@/components/ui/live-status-region";
import { useFocusRestoration } from "@/hooks/useFocusRestoration";
import type { HiddenReleaseEntry } from "@/hooks/useHiddenReleases";
import { getResultKey } from "@/lib/resultNormalizer";
import type { JackettSearchResult } from "@/types/search";

const HIDDEN_DATE_FORMATTER = new Intl.DateTimeFormat();
const HIDDEN_ROW_ESTIMATED_HEIGHT = 56;
const HIDDEN_LIST_MAX_HEIGHT = 288;

function formatHiddenDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : HIDDEN_DATE_FORMATTER.format(date);
}

interface HiddenReleaseRowProps {
  entry: HiddenReleaseEntry;
  index: number;
  onUnhide: (key: string, index: number) => void;
  registerButton: (key: string, node: HTMLButtonElement | null) => void;
}

const HiddenReleaseRow = memo(function HiddenReleaseRow({
  entry,
  index,
  onUnhide,
  registerButton,
}: HiddenReleaseRowProps) {
  const formattedDate = useMemo(
    () => formatHiddenDate(entry.hiddenAt),
    [entry.hiddenAt]
  );

  return (
    <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border/40 hover:bg-muted/40 transition-colors">
      <div className="min-w-0 flex-1">
        <p
          className="text-xs font-medium text-foreground truncate"
          title={entry.title}
        >
          {entry.title}
        </p>
        <p className="text-[10px] text-muted-foreground font-mono">
          Hidden {formattedDate}
        </p>
      </div>
      <Button
        ref={(node) => registerButton(entry.key, node)}
        type="button"
        variant="outline"
        size="sm"
        aria-label={`Unhide ${entry.title}`}
        onClick={() => onUnhide(entry.key, index)}
        className="h-7 px-2.5 text-xs rounded-full gap-1 shrink-0"
      >
        <Eye className="h-3 w-3" aria-hidden="true" />
        Unhide
      </Button>
    </div>
  );
});

interface HiddenReleasesTabProps {
  hiddenReleases: HiddenReleaseEntry[];
  currentResults: JackettSearchResult[];
  onUnhideKeys: (keys: string[]) => void;
  onClearAllHidden: () => void;
}

export function HiddenReleasesTab({
  hiddenReleases,
  currentResults,
  onUnhideKeys,
  onClearAllHidden,
}: HiddenReleasesTabProps) {
  const [searchText, setSearchText] = useState("");
  const deferredSearchText = useDeferredValue(searchText);
  const [thisSearchOnly, setThisSearchOnly] = useState(
    currentResults.length > 0
  );
  const searchInputRef = useRef<HTMLInputElement>(null);
  const unhideButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const { scheduleFocus, scheduleListFocus } = useFocusRestoration();

  const currentResultKeySet = useMemo(() => {
    const keys = new Set<string>();
    for (const r of currentResults) {
      keys.add(getResultKey(r));
    }
    return keys;
  }, [currentResults]);

  const currentSearchHiddenKeys = useMemo(
    () =>
      hiddenReleases
        .filter((entry) => currentResultKeySet.has(entry.key))
        .map((entry) => entry.key),
    [currentResultKeySet, hiddenReleases]
  );

  const visibleHidden = useMemo(() => {
    const q = deferredSearchText.trim().toLowerCase();
    return hiddenReleases.filter((entry) => {
      if (thisSearchOnly && !currentResultKeySet.has(entry.key)) {
        return false;
      }
      if (!q) return true;
      return entry.title.toLowerCase().includes(q);
    });
  }, [currentResultKeySet, deferredSearchText, hiddenReleases, thisSearchOnly]);

  const registerUnhideButton = useCallback(
    (key: string, node: HTMLButtonElement | null) => {
      if (node) {
        unhideButtonRefs.current.set(key, node);
      } else {
        unhideButtonRefs.current.delete(key);
      }
    },
    []
  );

  const handleUnhideOne = useCallback(
    (key: string, index: number) => {
      onUnhideKeys([key]);
      scheduleListFocus(
        () => Array.from(unhideButtonRefs.current.values()),
        index,
        () => searchInputRef.current
      );
    },
    [onUnhideKeys, scheduleListFocus]
  );

  const handleRestoreCurrentSearch = useCallback(() => {
    onUnhideKeys(currentSearchHiddenKeys);
    scheduleFocus(searchInputRef);
  }, [currentSearchHiddenKeys, onUnhideKeys, scheduleFocus]);

  const computeItemKey = useCallback(
    (_index: number, entry: HiddenReleaseEntry) => entry.key,
    []
  );

  const renderHiddenRow = useCallback(
    (index: number, entry: HiddenReleaseEntry) => (
      <HiddenReleaseRow
        entry={entry}
        index={index}
        onUnhide={handleUnhideOne}
        registerButton={registerUnhideButton}
      />
    ),
    [handleUnhideOne, registerUnhideButton]
  );

  const listHeight = Math.min(
    HIDDEN_LIST_MAX_HEIGHT,
    Math.max(
      HIDDEN_ROW_ESTIMATED_HEIGHT,
      visibleHidden.length * HIDDEN_ROW_ESTIMATED_HEIGHT
    )
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          ref={searchInputRef}
          size="sm"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Search hidden releases by title..."
          aria-label="Search hidden releases"
          className="flex-1 min-w-[180px] h-8 text-xs bg-background"
        />
        {currentResults.length > 0 && (
          <button
            type="button"
            aria-pressed={thisSearchOnly}
            onClick={() => setThisSearchOnly((prev) => !prev)}
            className={`h-8 rounded-full px-3 text-xs font-semibold border transition-colors ${
              thisSearchOnly
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground border-control-border hover:text-foreground"
            }`}
          >
            This search only ({currentSearchHiddenKeys.length})
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <LiveStatusRegion
          srOnly
          message={`Showing ${visibleHidden.length} of ${hiddenReleases.length} hidden releases`}
        />
        <span className="text-muted-foreground font-mono tabular-nums">
          Showing {visibleHidden.length} of {hiddenReleases.length} hidden
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {currentSearchHiddenKeys.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRestoreCurrentSearch}
              className="h-7 px-2.5 text-xs rounded-full gap-1"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Restore current search ({currentSearchHiddenKeys.length})
            </Button>
          )}
          {hiddenReleases.length > 0 && (
            <InlineConfirmAction
              triggerLabel={
                <>
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  Clear all
                </>
              }
              confirmLabel={`Confirm clear all (${hiddenReleases.length})`}
              onConfirm={onClearAllHidden}
              confirmFallbackRef={searchInputRef}
            />
          )}
        </div>
      </div>

      {visibleHidden.length === 0 ? (
        <div className="rounded-xl border border-border/60 bg-secondary/15 px-4 py-8 text-center text-xs text-muted-foreground">
          {hiddenReleases.length === 0
            ? "No hidden releases stored."
            : "No hidden releases match your current filter."}
        </div>
      ) : (
        <div
          className="rounded-xl border border-border/60 bg-background overflow-hidden"
          style={{ height: listHeight }}
        >
          <Virtuoso
            className="h-full scrollbar-thin scrollbar-thumb-primary/20"
            data={visibleHidden}
            initialItemCount={Math.min(visibleHidden.length, 6)}
            overscan={200}
            computeItemKey={computeItemKey}
            itemContent={renderHiddenRow}
          />
        </div>
      )}
    </div>
  );
}
