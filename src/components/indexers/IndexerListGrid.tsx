import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { useAnnouncer } from "@/hooks/useAnnouncer";
import type { IndexerHealthOverride } from "@/hooks/useIndexers";
import { FetchTimeoutError, isAbortError } from "@/lib/fetchWithTimeout";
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
  const { announcePolite, announceAssertive } = useAnnouncer();
  const mountedRef = useRef(true);
  const controllersRef = useRef<Map<string, AbortController>>(new Map());

  useEffect(() => {
    mountedRef.current = true;
    const controllers = controllersRef.current;
    return () => {
      mountedRef.current = false;
      for (const controller of controllers.values()) {
        controller.abort();
      }
      controllers.clear();
    };
  }, []);

  const selectedSet = useMemo(
    () => new Set(selectedIndexers),
    [selectedIndexers]
  );

  const handleTestIndexer = useCallback(
    async (indexer: Indexer) => {
      controllersRef.current.get(indexer.id)?.abort();
      const controller = new AbortController();
      controllersRef.current.set(indexer.id, controller);

      const displayName = indexer.name?.trim() || indexer.id;
      announcePolite(`Testing ${displayName}...`);
      setTestStates((prev) => ({
        ...prev,
        [indexer.id]: { status: "testing" },
      }));
      try {
        const result = await testIndexer(indexer.id, controller.signal);
        if (
          !mountedRef.current ||
          controller.signal.aborted ||
          controllersRef.current.get(indexer.id) !== controller
        ) {
          return;
        }
        const latencyMs = Math.round(result.latency_ms);
        setTestStates((prev) => ({
          ...prev,
          [indexer.id]: {
            status: result.status,
            latencyMs,
            error: result.error,
          },
        }));
        if (result.status === "ok") {
          announcePolite(`${displayName} test passed in ${latencyMs} ms`);
        } else {
          announceAssertive(
            `${displayName} test failed: ${result.error || "Unknown error"}`
          );
        }
        onIndexerTested?.(result);
      } catch (err) {
        if (
          !mountedRef.current ||
          controller.signal.aborted ||
          controllersRef.current.get(indexer.id) !== controller ||
          (isAbortError(err) && !(err instanceof FetchTimeoutError))
        ) {
          return;
        }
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
        announceAssertive(`${displayName} test failed: ${message}`);
      } finally {
        if (controllersRef.current.get(indexer.id) === controller) {
          controllersRef.current.delete(indexer.id);
        }
      }
    },
    [announceAssertive, announcePolite, onIndexerTested]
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
