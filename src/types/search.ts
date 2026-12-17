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
  PublishDate?: string | null;
  Category?: number[] | null;
  CategoryDesc?: string | null;
  Grabs?: number | null;
  DownloadVolumeFactor?: number | null;
  UploadVolumeFactor?: number | null;
  MagnetUri?: string | null;
  DownloadLink?: string | null;
}

export type SizePreset = "lt2" | "2to10" | "gt10";

export interface StructuredFacetFilters {
  hideDead: boolean;
  minSeeders: number | null;
  sizePreset: SizePreset | null;
  qualities: string[];
  codecs: string[];
  year: number | null;
  freeleechOnly: boolean;
}

export const DEFAULT_FACET_FILTERS: StructuredFacetFilters = {
  hideDead: false,
  minSeeders: null,
  sizePreset: null,
  qualities: [],
  codecs: [],
  year: null,
  freeleechOnly: false,
};

export interface TorznabCategoryOption {
  id: number;
  label: string;
}

export const TORZNAB_CATEGORIES: readonly TorznabCategoryOption[] = [
  { id: 2000, label: "Movies" },
  { id: 5000, label: "TV" },
  { id: 3000, label: "Audio" },
  { id: 4000, label: "PC" },
  { id: 7000, label: "Books" },
  { id: 1000, label: "Console" },
  { id: 8000, label: "Other" },
] as const;

export const VALID_TORZNAB_CATEGORY_IDS = new Set<number>(
  TORZNAB_CATEGORIES.map((c) => c.id)
);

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
