export interface IndexerCategory {
  id: string;
  name: string;
  group: string;
}

export interface Indexer {
  id: string;
  site_link: string;
  categories?: IndexerCategory[];
}

export interface IndexersResponse {
  indexers: Indexer[];
  total: number;
}

export interface IndexerSelectionState {
  selectedIndexers: string[];
  searchMode: "all" | "selected";
}
