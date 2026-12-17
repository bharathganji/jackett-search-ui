/**
 * Interface for Jackett search results
 */
export interface JackettSearchResult {
  Title: string;
  Link: string;
  InfoHash: string | null;
  Seeders: number;
  Leechers: number | null;
  Size: string | number;
  IndexerId: string;
  Year: number | null;
  Details: string;
  Relevance?: number;
}

export type IndexerSearchStatusState =
  | "pending"
  | "complete"
  | "empty"
  | "failed"
  | "cancelled";

export interface IndexerSearchStatus {
  indexerId: string;
  status: IndexerSearchStatusState;
  resultCount: number;
  error?: string;
}

export interface SearchCompleteSummary {
  completed?: string[];
  failed?: Array<
    | string
    | { indexer?: string; id?: string; indexer_id?: string; error?: string }
  >;
  results_count?: number;
  indexer?: string;
  status?: string;
  message?: string;
}
