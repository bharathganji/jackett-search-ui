export type IndexerCircuitState = "closed" | "open" | "half_open";

export interface IndexerSubcategory {
  id: number;
  name: string;
  group: string;
}

export interface Indexer {
  id: string;
  site_link: string;
  categories?: string[];
  subcategories?: IndexerSubcategory[] | null;
  tags?: string[] | null;
  language?: string | null;
  description?: string | null;
  name?: string | null;
  type?: string | null;
  last_error?: string | null;
  search_capabilities?: Record<string, string[]> | null;
  circuit_state?: IndexerCircuitState | null;
  cooldown_remaining_s?: number | null;
  consecutive_failures?: number | null;
}

export interface IndexerTestResponse {
  id: string;
  status: "ok" | "error";
  latency_ms: number;
  error: string | null;
  circuit_state: IndexerCircuitState;
  cooldown_remaining_s: number;
  consecutive_failures: number;
}

export interface IndexersResponse {
  indexers: Indexer[];
  total: number;
}

export interface IndexerSelectionState {
  selectedIndexers: string[];
  searchMode: "all" | "selected";
}
