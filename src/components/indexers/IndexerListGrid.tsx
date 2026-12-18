import { useCallback, useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import type { IndexerHealthOverride } from "@/hooks/useIndexers";
import { testIndexer } from "@/lib/indexerApi";
import type { Indexer, IndexerTestResponse } from "@/types/indexer";

import { IndexerCard, type InlineTestState } from "./IndexerCard";
import { getIndexerGroups } from "./indexerUtils";

export interface IndexerListGridProps {
  filteredIndexers: Indexer[];
  selectedIndexers: string[];
  healthOverrides?: Record<string, IndexerHealthOverride> | undefined;
  onToggleIndexer: (indexerId: string) => void;
  onIndexerTested?: ((result: IndexerTestResponse) => void) | undefined;
}

export function IndexerListGrid({
  filteredIndexers,
  selectedIndexers,
  healthOverrides,
  onToggleIndexer,
  onIndexerTested,
}: IndexerListGridProps) {
  const [testStates, setTestStates] = useState<Record<string, InlineTestState>>(
    {}
  );

  const selectedSet = useMemo(
    () => new Set(selectedIndexers),
    [selectedIndexers]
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

  const handleTestIndexerClick = useCallback(
    (indexer: Indexer) => {
      void handleTestIndexer(indexer);
    },
    [handleTestIndexer]
  );

  return (
    <>
      <div className="relative max-h-80 overflow-y-auto pr-2 custom-scrollbar">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {filteredIndexers.map((indexer) => (
            <IndexerCard
              key={indexer.id}
              indexer={indexer}
              isSelected={selectedSet.has(indexer.id)}
              groups={getIndexerGroups(indexer)}
              healthOverride={healthOverrides?.[indexer.id]}
              testState={testStates[indexer.id]}
              onToggleIndexer={onToggleIndexer}
              onTestIndexer={handleTestIndexerClick}
            />
          ))}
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
