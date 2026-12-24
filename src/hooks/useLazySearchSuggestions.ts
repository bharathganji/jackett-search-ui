import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { SuggestionItem } from "@/components/search/SearchSuggestionsGrid";
import type { RecentSearchEntry } from "@/hooks/useRecentSearches";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import type {
  clampSuggestionsGridPosition,
  resolveSuggestionsKeyDown,
} from "@/lib/menuNavigation";
import type { buildSearchSuggestions } from "@/lib/structuredSearchDisplay";

interface SuggestionsModules {
  buildSearchSuggestions: typeof buildSearchSuggestions;
  clampSuggestionsGridPosition: typeof clampSuggestionsGridPosition;
  resolveSuggestionsKeyDown: typeof resolveSuggestionsKeyDown;
}

let cachedSuggestionsModules: SuggestionsModules | null = null;
let pendingSuggestionsModules: Promise<SuggestionsModules> | null = null;

function loadSuggestionsModules(): Promise<SuggestionsModules> {
  if (cachedSuggestionsModules) {
    return Promise.resolve(cachedSuggestionsModules);
  }
  if (!pendingSuggestionsModules) {
    pendingSuggestionsModules = Promise.all([
      import("@/lib/structuredSearchDisplay"),
      import("@/lib/menuNavigation"),
    ]).then(([displayMod, navMod]) => {
      cachedSuggestionsModules = {
        buildSearchSuggestions: displayMod.buildSearchSuggestions,
        clampSuggestionsGridPosition: navMod.clampSuggestionsGridPosition,
        resolveSuggestionsKeyDown: navMod.resolveSuggestionsKeyDown,
      };
      return cachedSuggestionsModules;
    });
  }
  return pendingSuggestionsModules;
}

interface UseLazySearchSuggestionsOptions {
  query: string;
  recentEntries: RecentSearchEntry[];
  savedSearches: SavedSearchRecipe[];
  includeSavedSearches: boolean;
  activeRow: number;
  activeCol: 0 | 1 | 2;
  setActiveRow: (row: number) => void;
  setActiveCol: (col: 0 | 1 | 2) => void;
  rowHasSaveAction: (item: SuggestionItem | undefined) => boolean;
}

export function useLazySearchSuggestions({
  query,
  recentEntries,
  savedSearches,
  includeSavedSearches,
  activeRow,
  activeCol,
  setActiveRow,
  setActiveCol,
  rowHasSaveAction,
}: UseLazySearchSuggestionsOptions) {
  const [mods, setMods] = useState<SuggestionsModules | null>(
    () => cachedSuggestionsModules
  );

  const ensureLoaded = useCallback(() => {
    if (cachedSuggestionsModules) {
      const loaded = cachedSuggestionsModules;
      setMods((prev) => prev ?? loaded);
      return;
    }
    void loadSuggestionsModules().then((loaded) => {
      setMods((prev) => prev ?? loaded);
    });
  }, []);

  const suggestions = useMemo<SuggestionItem[]>(
    () =>
      mods
        ? mods.buildSearchSuggestions(
            query,
            recentEntries,
            savedSearches,
            includeSavedSearches,
            10
          )
        : [],
    [includeSavedSearches, mods, query, recentEntries, savedSearches]
  );

  useEffect(() => {
    if (!mods) return;
    const clamped = mods.clampSuggestionsGridPosition(
      activeRow,
      activeCol,
      suggestions.length,
      (r) => (rowHasSaveAction(suggestions[r]) ? 2 : 1)
    );
    if (clamped.row !== activeRow) setActiveRow(clamped.row);
    if (clamped.col !== activeCol) setActiveCol(clamped.col);
  }, [
    activeCol,
    activeRow,
    mods,
    rowHasSaveAction,
    setActiveCol,
    setActiveRow,
    suggestions,
  ]);

  const resolveKeyDown = useCallback(
    (params: Parameters<typeof resolveSuggestionsKeyDown>[0]) => {
      ensureLoaded();
      return mods ? mods.resolveSuggestionsKeyDown(params) : null;
    },
    [ensureLoaded, mods]
  );

  return {
    suggestions,
    ensureLoaded,
    resolveKeyDown,
  };
}

const MAYBE_MEDIA_URL_RE = /imdb\.com|themoviedb\.org|thetvdb\.com/i;

export function useSmartQueryTrigger(
  query: string,
  initialValue: string,
  enabled: boolean
) {
  const [pendingPaste, setPendingPaste] = useState<{
    text: string;
    seq: number;
  } | null>(null);
  const [mounted, setMounted] = useState(() => Boolean(initialValue.trim()));
  const pasteSeqRef = useRef(0);

  useEffect(() => {
    if (!mounted && query.trim().length > 0) setMounted(true);
  }, [mounted, query]);

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLInputElement>) => {
      if (!enabled) return;
      const pasted = e.clipboardData?.getData("text")?.trim() ?? "";
      if (!pasted || !MAYBE_MEDIA_URL_RE.test(pasted)) return;
      e.preventDefault();
      pasteSeqRef.current += 1;
      setMounted(true);
      setPendingPaste({ text: pasted, seq: pasteSeqRef.current });
    },
    [enabled]
  );

  const consumePendingPaste = useCallback(() => setPendingPaste(null), []);

  return { mounted, pendingPaste, handlePaste, consumePendingPaste };
}
