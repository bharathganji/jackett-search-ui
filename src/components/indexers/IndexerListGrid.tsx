import { useCallback, useState } from "react";

import {
  AlertCircle,
  Check,
  CheckCircle2,
  Globe,
  Loader2,
  Play,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { testIndexer } from "@/lib/indexerApi";
import { getSafeUrl } from "@/lib/utils";
import type { Indexer, IndexerTestResponse } from "@/types/indexer";

import { getIndexerGroups, getIndexerHealthBadge } from "./indexerUtils";

export interface IndexerListGridProps {
  filteredIndexers: Indexer[];
  selectedIndexers: string[];
  onToggleIndexer: (indexerId: string) => void;
  onIndexerTested?: ((result: IndexerTestResponse) => void) | undefined;
}

interface InlineTestState {
  status: "testing" | "ok" | "error";
  latencyMs?: number;
  error?: string | null;
}

export function IndexerListGrid({
  filteredIndexers,
  selectedIndexers,
  onToggleIndexer,
  onIndexerTested,
}: IndexerListGridProps) {
  const [testStates, setTestStates] = useState<Record<string, InlineTestState>>(
    {}
  );

  const handleTestIndexer = useCallback(
    async (indexer: Indexer) => {
      setTestStates((prev) => ({
        ...prev,
        [indexer.id]: { status: "testing" },
      }));
      try {
        const result = await testIndexer(indexer.id);
        setTestStates((prev) => ({
          ...prev,
          [indexer.id]: {
            status: result.status,
            latencyMs: Math.round(result.latency_ms),
            error: result.error,
          },
        }));
        onIndexerTested?.(result);
      } catch (err) {
        const message =
          err instanceof Error && err.message
            ? err.message
            : "Indexer test failed";
        setTestStates((prev) => ({
          ...prev,
          [indexer.id]: {
            status: "error",
            error: message,
          },
        }));
      }
    },
    [onIndexerTested]
  );

  return (
    <>
      <div className="relative max-h-80 overflow-y-auto pr-2 custom-scrollbar">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {filteredIndexers.map((indexer) => {
            const isSelected = selectedIndexers.includes(indexer.id);
            const groups = getIndexerGroups(indexer);
            const fullCategoryTitle = groups.join(", ");
            const displayName = indexer.name?.trim() || indexer.id;
            const trackerType = indexer.type?.trim();
            const language = indexer.language?.trim();
            const description = indexer.description?.trim();
            const tags = (indexer.tags ?? []).filter(
              (t) => t.trim().length > 0
            );
            const healthBadge = getIndexerHealthBadge(indexer);
            const testState = testStates[indexer.id];
            const isTesting = testState?.status === "testing";

            return (
              <div
                key={indexer.id}
                title={description || undefined}
                className={`flex flex-col gap-1.5 p-3 min-h-[44px] rounded-xl border transition-all duration-300 ${
                  isSelected
                    ? "bg-primary/15 border-primary/50 shadow-sm"
                    : "bg-secondary/30 border-border/40 hover:border-primary/40 hover:bg-primary/5"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="relative flex items-center gap-3 flex-1 min-w-0 min-h-[44px] cursor-pointer rounded-lg focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2">
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={isSelected}
                      onChange={() => onToggleIndexer(indexer.id)}
                    />
                    <span
                      aria-hidden="true"
                      className={`w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${
                        isSelected
                          ? "bg-primary border-primary"
                          : "border-muted-foreground/80"
                      }`}
                    >
                      {isSelected && (
                        <Check
                          className="h-3 w-3 text-primary-foreground stroke-[3px]"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <span
                      className={`text-sm font-semibold truncate ${isSelected ? "text-primary" : "text-foreground/80"}`}
                      title={
                        description
                          ? `${displayName} — ${description}`
                          : displayName
                      }
                    >
                      {displayName}
                    </span>
                  </label>
                  <a
                    href={getSafeUrl(indexer.site_link)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Visit ${displayName} website`}
                    className="text-muted-foreground hover:text-primary hover:bg-primary/10 p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full transition-all focus-visible:ring-2 focus-visible:ring-primary shrink-0"
                  >
                    <Globe className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>

                {(trackerType || language || healthBadge) && (
                  <div className="flex flex-wrap items-center gap-1.5 pl-8">
                    {trackerType && (
                      <Badge
                        variant="outline"
                        className="px-1.5 py-0 text-[10px] font-semibold leading-4 rounded-md capitalize"
                      >
                        {trackerType}
                      </Badge>
                    )}
                    {language && (
                      <Badge
                        variant="secondary"
                        className="px-1.5 py-0 text-[10px] font-mono font-medium leading-4 rounded-md"
                      >
                        {language}
                      </Badge>
                    )}
                    {healthBadge && (
                      <Badge
                        variant={healthBadge.variant}
                        title={healthBadge.title}
                        className="px-1.5 py-0 text-[10px] font-semibold leading-4 rounded-md"
                      >
                        {healthBadge.label}
                      </Badge>
                    )}
                  </div>
                )}

                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 pl-8">
                    {tags.slice(0, 4).map((tag) => (
                      <Badge
                        key={tag}
                        variant="outline"
                        className="px-1.5 py-0 text-[10px] font-medium leading-4 rounded-full text-muted-foreground"
                      >
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}

                {groups.length > 0 && (
                  <div
                    className="flex flex-wrap gap-1 pl-8"
                    title={fullCategoryTitle}
                  >
                    {groups.slice(0, 3).map((group) => (
                      <Badge
                        key={group}
                        variant="secondary"
                        className="px-1.5 py-0 text-[10px] font-medium leading-4 rounded-md"
                      >
                        {group}
                      </Badge>
                    ))}
                    {groups.length > 3 && (
                      <Badge
                        variant="outline"
                        className="px-1.5 py-0 text-[10px] font-medium leading-4 rounded-md text-muted-foreground"
                      >
                        +{groups.length - 3}
                      </Badge>
                    )}
                  </div>
                )}

                <div className="mt-1 pt-1.5 border-t border-border/30 flex items-center justify-between gap-2 pl-8">
                  <button
                    type="button"
                    disabled={isTesting}
                    onClick={() => void handleTestIndexer(indexer)}
                    aria-label={`Test ${displayName}`}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-full border border-border/60 bg-background/80 hover:border-primary/50 hover:bg-primary/5 text-xs font-semibold text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 cursor-pointer"
                  >
                    {isTesting ? (
                      <>
                        <Loader2
                          className="h-3.5 w-3.5 animate-spin text-primary"
                          aria-hidden="true"
                        />
                        <span>Testing...</span>
                      </>
                    ) : testState?.status === "ok" ? (
                      <>
                        <CheckCircle2
                          className="h-3.5 w-3.5 text-emerald-500"
                          aria-hidden="true"
                        />
                        <span className="font-mono">
                          Passed · {testState.latencyMs ?? 0} ms
                        </span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3 w-3" aria-hidden="true" />
                        <span>Test</span>
                      </>
                    )}
                  </button>
                  {testState?.status === "error" && testState.error && (
                    <span
                      role="status"
                      title={testState.error}
                      className="inline-flex items-center gap-1 text-[11px] text-destructive truncate max-w-[140px]"
                    >
                      <AlertCircle
                        className="h-3 w-3 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate">{testState.error}</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {selectedIndexers.length > 0 && (
        <div className="pt-4 border-t border-border/30">
          <div className="flex flex-wrap gap-2">
            {selectedIndexers.slice(0, 15).map((id) => (
              <Badge
                key={id}
                variant="info"
                className="px-3 py-1 font-bold text-[10px] rounded-full shadow-sm"
              >
                {id}
              </Badge>
            ))}
            {selectedIndexers.length > 15 && (
              <Badge
                variant="outline"
                className="px-3 py-1 bg-secondary/50 border-border/60 text-muted-foreground text-[10px] font-bold rounded-full shadow-sm"
              >
                +{selectedIndexers.length - 15} MORE
              </Badge>
            )}
          </div>
        </div>
      )}
    </>
  );
}
