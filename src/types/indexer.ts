export type IndexerCircuitState = "closed" | "open" | "half_open";

export interface Indexer {
  id: string;
  site_link: string;
  categories?: string[];
  name?: string | null;
  type?: string | null;
  last_error?: string | null;
  search_capabilities?: Record<string, string[]> | null;
  circuit_state?: IndexerCircuitState | null;
  cooldown_remaining_s?: number | null;
  consecutive_failures?: number | null;
}

export interface IndexersResponse {
  indexers: Indexer[];
  total: number;
}

export interface IndexerSelectionState {
  selectedIndexers: string[];
  searchMode: "all" | "selected";
}
