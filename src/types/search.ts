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
  // Additive Jackett metadata fields (Feature 3)
  Imdb?: number | string | null;
  TMDb?: number | null;
  TVDBId?: number | null;
  Poster?: string | null;
  Files?: number | null;
  MinimumRatio?: number | null;
  MinimumSeedTime?: number | null;
  TrackerType?: string | null;
  Description?: string | null;
  Genres?: string[] | null;
  Tags?: string[] | null;
  Comments?: string | null;
  // Grouped tracker mirrors (Feature 1)
  mirrors?: JackettSearchResult[];
}

export type SizePreset = "lt2" | "2to10" | "gt10";
export type TvPackMode = "pack" | "episode";
export type PublishAgePreset = "24h" | "7d" | "30d" | "1y";
export type TrackerTypeFilter = "public" | "private";
export type RowDensity = "comfortable" | "compact";
export type BuiltInQualityPresetId =
  "balanced_1080p" | "4k_hdr" | "small_hevc" | "freeleech_first";

export type QualityPresetId = BuiltInQualityPresetId | (string & {});

export type SearchType = "search" | "movie" | "tvsearch" | "music" | "book";
export type SearchMode = "search" | "browse";

export interface BrowseCategoryShelfItem {
  id: string;
  label: string;
  categoryId: number | null;
  description: string;
}

export interface StructuredSearchParams {
  searchType: SearchType;
  imdbId: string;
  tmdbId: string;
  tvdbId: string;
  season: string;
  ep: string;
  year: string;
  artist?: string | undefined;
  album?: string | undefined;
  author?: string | undefined;
  title?: string | undefined;
}

export interface StructuredFacetFilters {
  hideDead: boolean;
  hideInClient?: boolean | undefined;
  minSeeders: number | null;
  sizePreset: SizePreset | null;
  minGB?: number | null | undefined;
  maxGB?: number | null | undefined;
  qualities: string[];
  codecs: string[];
  sources: string[];
  hdr: string[];
  year: number | null;
  freeleechOnly: boolean;
  seasons: number[];
  episodes?: number[] | undefined;
  tvMode: TvPackMode | null;
  audio: string[];
  languages?: string[] | undefined;
  audioFlags?: string[] | undefined;
  editions?: string[] | undefined;
  releaseGroups: string[];
  musicFormats?: string[] | undefined;
  musicMedia?: string[] | undefined;
  bookFormats?: string[] | undefined;
  genres?: string[] | undefined;
  tags?: string[] | undefined;
  publishAge: PublishAgePreset | null;
  trackerType: TrackerTypeFilter | null;
}

export interface TorznabCategoryOption {
  id: number;
  label: string;
}

export interface TorznabCategoryGroup {
  id: number;
  label: string;
  subcategories: readonly TorznabCategoryOption[];
}

export type IndexerSearchStatusState =
  "pending" | "complete" | "empty" | "failed" | "cancelled";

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
