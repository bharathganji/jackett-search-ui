import { useEffect, useRef } from "react";

import { useSmartQuerySuggestion } from "@/hooks/useSmartQuerySuggestion";
import type { StructuredSearchParams } from "@/types/search";

import { SmartQueryBanner } from "./SmartQueryBanner";

export interface PendingMediaPaste {
  text: string;
  seq: number;
}

interface SmartQueryControllerProps {
  query: string;
  setQuery: (next: string) => void;
  structuredParams: StructuredSearchParams;
  onStructuredParamsChange: (next: StructuredSearchParams) => void;
  pendingPaste: PendingMediaPaste | null;
  onConsumePendingPaste: () => void;
  onRestoreFocus: () => void;
}

export function SmartQueryController({
  query,
  setQuery,
  structuredParams,
  onStructuredParamsChange,
  pendingPaste,
  onConsumePendingPaste,
  onRestoreFocus,
}: SmartQueryControllerProps) {
  const smartQuery = useSmartQuerySuggestion({
    query,
    setQuery,
    structuredParams,
    onStructuredParamsChange,
  });
  const { processPastedText } = smartQuery;
  const lastHandledSeqRef = useRef(0);

  useEffect(() => {
    if (!pendingPaste || pendingPaste.seq === lastHandledSeqRef.current) return;
    lastHandledSeqRef.current = pendingPaste.seq;
    processPastedText(pendingPaste.text);
    onConsumePendingPaste();
  }, [onConsumePendingPaste, pendingPaste, processPastedText]);

  if (!smartQuery.pastedNotice && !smartQuery.suggestion) return null;

  return (
    <SmartQueryBanner
      pastedNotice={smartQuery.pastedNotice}
      onChangePastedMediaType={smartQuery.handleChangePastedMediaType}
      onUndoPaste={smartQuery.handleUndoPaste}
      onDismissPasteNotice={smartQuery.handleDismissPasteNotice}
      suggestion={smartQuery.suggestion}
      onAcceptSuggestion={smartQuery.handleAcceptSuggestion}
      onDismissSuggestion={smartQuery.handleDismissSuggestion}
      onRestoreFocus={onRestoreFocus}
    />
  );
}
