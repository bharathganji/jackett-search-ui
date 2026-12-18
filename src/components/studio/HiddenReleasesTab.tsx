import { useMemo, useState } from "react";

import { Eye, RotateCcw, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { HiddenReleaseEntry } from "@/hooks/useHiddenReleases";
import { getResultKey } from "@/lib/resultNormalizer";
import type { JackettSearchResult } from "@/types/search";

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
  const [thisSearchOnly, setThisSearchOnly] = useState(
    currentResults.length > 0
  );
  const [confirmClearAll, setConfirmClearAll] = useState(false);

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
    const q = searchText.trim().toLowerCase();
    return hiddenReleases.filter((entry) => {
      if (thisSearchOnly && !currentResultKeySet.has(entry.key)) {
        return false;
      }
      if (!q) return true;
      return entry.title.toLowerCase().includes(q);
    });
  }, [currentResultKeySet, hiddenReleases, searchText, thisSearchOnly]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input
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
                : "bg-background text-muted-foreground border-border/70 hover:text-foreground"
            }`}
          >
            This search only ({currentSearchHiddenKeys.length})
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground font-mono tabular-nums">
          Showing {visibleHidden.length} of {hiddenReleases.length} hidden
        </span>
        <div className="flex items-center gap-2">
          {currentSearchHiddenKeys.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onUnhideKeys(currentSearchHiddenKeys)}
              className="h-7 px-2.5 text-xs rounded-full gap-1"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Restore current search ({currentSearchHiddenKeys.length})
            </Button>
          )}
          {hiddenReleases.length > 0 &&
            (confirmClearAll ? (
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    onClearAllHidden();
                    setConfirmClearAll(false);
                  }}
                  className="h-7 px-2.5 text-xs rounded-full"
                >
                  Confirm clear all ({hiddenReleases.length})
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmClearAll(false)}
                  className="h-7 px-2 text-xs rounded-full"
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConfirmClearAll(true)}
                className="h-7 px-2.5 text-xs rounded-full text-muted-foreground hover:text-destructive gap-1"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                Clear all
              </Button>
            ))}
        </div>
      </div>

      {visibleHidden.length === 0 ? (
        <div className="rounded-xl border border-border/60 bg-secondary/15 px-4 py-8 text-center text-xs text-muted-foreground">
          {hiddenReleases.length === 0
            ? "No hidden releases stored."
            : "No hidden releases match your current filter."}
        </div>
      ) : (
        <ul className="max-h-72 overflow-y-auto divide-y divide-border/40 rounded-xl border border-border/60 bg-background">
          {visibleHidden.map((entry) => (
            <li
              key={entry.key}
              className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-muted/40 transition-colors"
            >
              <div className="min-w-0 flex-1">
                <p
                  className="text-xs font-medium text-foreground truncate"
                  title={entry.title}
                >
                  {entry.title}
                </p>
                <p className="text-[10px] text-muted-foreground font-mono">
                  Hidden {new Date(entry.hiddenAt).toLocaleDateString()}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-label={`Unhide ${entry.title}`}
                onClick={() => onUnhideKeys([entry.key])}
                className="h-7 px-2.5 text-xs rounded-full gap-1 shrink-0"
              >
                <Eye className="h-3 w-3" aria-hidden="true" />
                Unhide
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
