import { useCallback, useRef, useState } from "react";

import type { RecentSearchMeta } from "@/hooks/useRecentSearches";
import { stripUrlQueryParams } from "@/lib/urlSearchStateDefaults";

interface UseIncognitoModeOptions {
  addToRecentSearches: (query: string, meta?: RecentSearchMeta) => void;
  onClearCache: () => void;
  onResetSearchState: () => void;
  announcePolite: (message: string) => void;
  onFallbackFocus?: () => void;
}

export function useIncognitoMode({
  addToRecentSearches: rawAddToRecentSearches,
  onClearCache,
  onResetSearchState,
  announcePolite,
  onFallbackFocus,
}: UseIncognitoModeOptions) {
  const [isIncognito, setIsIncognito] = useState(false);
  const isIncognitoRef = useRef(false);
  const incognitoButtonRef = useRef<HTMLButtonElement | null>(null);

  const addToRecentSearches = useCallback(
    (query: string, meta?: RecentSearchMeta) => {
      if (isIncognitoRef.current) return;
      rawAddToRecentSearches(query, meta);
    },
    [rawAddToRecentSearches]
  );

  const exitIncognito = useCallback(
    (options?: { restoreToggleFocus?: boolean }) => {
      if (!isIncognitoRef.current) return;
      isIncognitoRef.current = false;
      setIsIncognito(false);
      onClearCache();
      onResetSearchState();
      stripUrlQueryParams();
      announcePolite("Incognito mode disabled. Search state cleared.");
      if (options?.restoreToggleFocus) {
        if (incognitoButtonRef.current) {
          incognitoButtonRef.current.focus();
        } else {
          onFallbackFocus?.();
        }
      }
    },
    [announcePolite, onClearCache, onFallbackFocus, onResetSearchState]
  );

  const toggleIncognito = useCallback(() => {
    if (isIncognitoRef.current) {
      exitIncognito();
      return;
    }
    isIncognitoRef.current = true;
    setIsIncognito(true);
    onClearCache();
    stripUrlQueryParams();
    announcePolite(
      "Incognito mode enabled. Recent searches, URL history, and search cache are paused."
    );
  }, [announcePolite, exitIncognito, onClearCache]);

  return {
    isIncognito,
    incognitoButtonRef,
    addToRecentSearches,
    toggleIncognito,
    exitIncognito,
  };
}
