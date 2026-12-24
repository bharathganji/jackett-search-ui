import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { PastedMediaNotice } from "@/components/search/SmartQueryBanner";
import type * as SmartQueryParser from "@/lib/smartQueryParser";
import type { SearchType, StructuredSearchParams } from "@/types/search";

type SmartQueryParserModule = typeof SmartQueryParser;

const MAYBE_MEDIA_URL_RE = /imdb\.com|themoviedb\.org|thetvdb\.com/i;

let cachedParser: SmartQueryParserModule | null = null;
let parserPromise: Promise<SmartQueryParserModule> | null = null;

export function loadSmartQueryParser(): Promise<SmartQueryParserModule> {
  if (cachedParser) return Promise.resolve(cachedParser);
  if (!parserPromise) {
    parserPromise = import("@/lib/smartQueryParser").then((mod) => {
      cachedParser = mod;
      return mod;
    });
  }
  return parserPromise;
}

interface UseSmartQuerySuggestionOptions {
  query: string;
  setQuery: (next: string) => void;
  structuredParams: StructuredSearchParams;
  onStructuredParamsChange?:
    ((next: StructuredSearchParams) => void) | undefined;
}

export function useSmartQuerySuggestion({
  query,
  setQuery,
  structuredParams,
  onStructuredParamsChange,
}: UseSmartQuerySuggestionOptions) {
  const [pastedNotice, setPastedNotice] = useState<PastedMediaNotice | null>(
    null
  );
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [parserReady, setParserReady] = useState(() => cachedParser !== null);
  const previousStructuredRef = useRef<StructuredSearchParams | null>(null);

  useEffect(() => {
    if (parserReady || !onStructuredParamsChange || !query.trim()) return;
    let active = true;
    void loadSmartQueryParser().then(() => {
      if (active) setParserReady(true);
    });
    return () => {
      active = false;
    };
  }, [onStructuredParamsChange, parserReady, query]);

  const rawSuggestion = useMemo(() => {
    if (!onStructuredParamsChange || !parserReady || !cachedParser) return null;
    return cachedParser.parseSmartQuery(query, structuredParams);
  }, [onStructuredParamsChange, parserReady, query, structuredParams]);

  const suggestion =
    rawSuggestion && rawSuggestion.key !== dismissedKey ? rawSuggestion : null;

  const applyPastedMedia = useCallback(
    (
      mod: SmartQueryParserModule,
      parsed: SmartQueryParser.ParsedMediaUrl,
      originalText: string
    ) => {
      if (!onStructuredParamsChange) return;
      previousStructuredRef.current = structuredParams;
      const next = mod.applyParsedMediaUrl(parsed, structuredParams);
      onStructuredParamsChange(next);
      setQuery("");
      setDismissedKey(null);
      setPastedNotice({
        parsed,
        originalText,
        activeSearchType: parsed.searchType,
      });
    },
    [onStructuredParamsChange, setQuery, structuredParams]
  );

  const processPastedText = useCallback(
    (pasted: string) => {
      if (!onStructuredParamsChange || !pasted) return;
      if (cachedParser) {
        const parsed = cachedParser.parseMediaUrl(pasted);
        if (parsed && parsed.isUrl) {
          applyPastedMedia(cachedParser, parsed, pasted);
        } else {
          setQuery(pasted);
        }
        return;
      }

      void loadSmartQueryParser().then((mod) => {
        setParserReady(true);
        const parsed = mod.parseMediaUrl(pasted);
        if (parsed && parsed.isUrl) {
          applyPastedMedia(mod, parsed, pasted);
        } else {
          setQuery(pasted);
        }
      });
    },
    [applyPastedMedia, onStructuredParamsChange, setQuery]
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLInputElement>) => {
      if (!onStructuredParamsChange) return;
      const pasted = e.clipboardData?.getData("text")?.trim() ?? "";
      if (!pasted || !MAYBE_MEDIA_URL_RE.test(pasted)) return;

      if (cachedParser) {
        const parsed = cachedParser.parseMediaUrl(pasted);
        if (!parsed || !parsed.isUrl) return;
        e.preventDefault();
        applyPastedMedia(cachedParser, parsed, pasted);
        return;
      }

      e.preventDefault();
      processPastedText(pasted);
    },
    [applyPastedMedia, onStructuredParamsChange, processPastedText]
  );

  const handleChangePastedMediaType = useCallback(
    (type: Exclude<SearchType, "search">) => {
      if (!pastedNotice || !onStructuredParamsChange) return;
      const apply = (mod: SmartQueryParserModule) => {
        const next = mod.applyParsedMediaUrl(
          pastedNotice.parsed,
          structuredParams,
          type
        );
        onStructuredParamsChange(next);
        setPastedNotice({ ...pastedNotice, activeSearchType: type });
      };
      if (cachedParser) {
        apply(cachedParser);
      } else {
        void loadSmartQueryParser().then((mod) => {
          setParserReady(true);
          apply(mod);
        });
      }
    },
    [onStructuredParamsChange, pastedNotice, structuredParams]
  );

  const handleUndoPaste = useCallback(() => {
    if (!pastedNotice) return;
    if (previousStructuredRef.current && onStructuredParamsChange) {
      onStructuredParamsChange(previousStructuredRef.current);
    }
    setQuery(pastedNotice.originalText);
    setDismissedKey(
      `media:${pastedNotice.parsed.provider}:${pastedNotice.parsed.id}`
    );
    setPastedNotice(null);
    previousStructuredRef.current = null;
  }, [onStructuredParamsChange, pastedNotice, setQuery]);

  const handleDismissPasteNotice = useCallback(() => {
    setPastedNotice(null);
    previousStructuredRef.current = null;
  }, []);

  const handleAcceptSuggestion = useCallback(
    (item: SmartQueryParser.SmartQuerySuggestion) => {
      if (!onStructuredParamsChange) return;
      onStructuredParamsChange(item.nextParams);
      setQuery(item.cleanedQuery);
      setDismissedKey(null);
    },
    [onStructuredParamsChange, setQuery]
  );

  const handleDismissSuggestion = useCallback((key: string) => {
    setDismissedKey(key);
  }, []);

  return {
    pastedNotice,
    suggestion,
    handlePaste,
    processPastedText,
    handleChangePastedMediaType,
    handleUndoPaste,
    handleDismissPasteNotice,
    handleAcceptSuggestion,
    handleDismissSuggestion,
  };
}
