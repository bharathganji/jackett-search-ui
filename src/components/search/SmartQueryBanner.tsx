import { Sparkles, Undo2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { LiveStatusRegion } from "@/components/ui/live-status-region";
import type {
  ParsedMediaUrl,
  SmartQuerySuggestion,
} from "@/lib/smartQueryParser";
import type { SearchType } from "@/types/search";

export interface PastedMediaNotice {
  parsed: ParsedMediaUrl;
  originalText: string;
  activeSearchType: Exclude<SearchType, "search">;
}

export interface SmartQueryBannerProps {
  pastedNotice: PastedMediaNotice | null;
  onChangePastedMediaType: (type: Exclude<SearchType, "search">) => void;
  onUndoPaste: () => void;
  onDismissPasteNotice: () => void;
  suggestion: SmartQuerySuggestion | null;
  onAcceptSuggestion: (suggestion: SmartQuerySuggestion) => void;
  onDismissSuggestion: (key: string) => void;
  onRestoreFocus?: (() => void) | undefined;
}

export function SmartQueryBanner({
  pastedNotice,
  onChangePastedMediaType,
  onUndoPaste,
  onDismissPasteNotice,
  suggestion,
  onAcceptSuggestion,
  onDismissSuggestion,
  onRestoreFocus,
}: SmartQueryBannerProps) {
  const liveMessage = pastedNotice
    ? `Extracted ${pastedNotice.parsed.label}`
    : suggestion
      ? suggestion.summary
      : "";

  return (
    <>
      <LiveStatusRegion srOnly message={liveMessage} />
      {pastedNotice ? (
        <div
          role="region"
          aria-label="Extracted media identifier"
          className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs"
        >
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Extracted {pastedNotice.parsed.label}
          </span>

          {pastedNotice.parsed.ambiguousMediaType && (
            <div
              role="group"
              aria-label="Choose media type"
              className="inline-flex items-center rounded-full border border-border bg-background p-0.5 text-[11px]"
            >
              <button
                type="button"
                aria-pressed={pastedNotice.activeSearchType === "movie"}
                onClick={() => onChangePastedMediaType("movie")}
                className={`inline-flex items-center justify-center min-h-6 min-w-6 px-2 py-0.5 rounded-full font-medium transition-colors ${
                  pastedNotice.activeSearchType === "movie"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Movie
              </button>
              <button
                type="button"
                aria-pressed={pastedNotice.activeSearchType === "tvsearch"}
                onClick={() => onChangePastedMediaType("tvsearch")}
                className={`inline-flex items-center justify-center min-h-6 min-w-6 px-2 py-0.5 rounded-full font-medium transition-colors ${
                  pastedNotice.activeSearchType === "tvsearch"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                TV
              </button>
            </div>
          )}

          <div className="flex items-center gap-1 ml-auto">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onUndoPaste();
                onRestoreFocus?.();
              }}
              className="h-6 px-2 text-[11px]"
            >
              <Undo2 className="h-3 w-3 mr-1" aria-hidden="true" />
              Undo
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Dismiss extracted ID notice"
              onClick={() => {
                onDismissPasteNotice();
                onRestoreFocus?.();
              }}
              className="h-6 w-6 rounded-full"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : suggestion ? (
        <div
          role="region"
          aria-label="Smart query suggestion"
          className="flex flex-wrap items-center gap-1.5 text-xs"
        >
          <button
            type="button"
            onClick={() => {
              onAcceptSuggestion(suggestion);
              onRestoreFocus?.();
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-badge-primary-soft-border bg-badge-primary-soft px-3 py-1 text-xs font-medium text-badge-primary-soft-foreground hover:bg-badge-primary-soft-hover transition-colors cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{suggestion.summary}</span>
          </button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Dismiss query suggestion"
            onClick={() => {
              onDismissSuggestion(suggestion.key);
              onRestoreFocus?.();
            }}
            className="h-6 w-6 rounded-full text-muted-foreground hover:text-foreground"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </Button>
        </div>
      ) : null}
    </>
  );
}
