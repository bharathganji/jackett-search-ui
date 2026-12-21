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

export const DEFAULT_QUALITY_PRESET: BuiltInQualityPresetId = "balanced_1080p";

export const BUILT_IN_QUALITY_PRESET_IDS: readonly BuiltInQualityPresetId[] = [
  "balanced_1080p",
  "4k_hdr",
  "small_hevc",
  "freeleech_first",
] as const;

export const VALID_QUALITY_PRESETS = new Set<string>(
  BUILT_IN_QUALITY_PRESET_IDS
);

export function isBuiltInQualityPreset(
  value: unknown
): value is BuiltInQualityPresetId {
  return typeof value === "string" && VALID_QUALITY_PRESETS.has(value);
}

export function isCustomQualityProfileId(value: unknown): value is string {
  return (
    typeof value === "string" && /^custom-[a-zA-Z0-9_-]{1,64}$/.test(value)
  );
}

export function isValidQualityPreset(
  value: unknown,
  customIds?: ReadonlySet<string>
): value is QualityPresetId {
  if (typeof value !== "string") return false;
  if (VALID_QUALITY_PRESETS.has(value)) return true;
  if (customIds && customIds.has(value)) return true;
  return false;
}

export type SearchType = "search" | "movie" | "tvsearch";
export type SearchMode = "search" | "browse";

export interface BrowseCategoryShelfItem {
  id: string;
  label: string;
  categoryId: number | null;
  description: string;
}

export const BROWSE_CATEGORY_SHELF: readonly BrowseCategoryShelfItem[] = [
  {
    id: "movies",
    label: "Movies",
    categoryId: 2000,
    description: "Latest films & remuxes",
  },
  {
    id: "tv",
    label: "TV",
    categoryId: 5000,
    description: "New episodes & season packs",
  },
  {
    id: "audio",
    label: "Audio",
    categoryId: 3000,
    description: "FLAC, MP3 & audiobooks",
  },
  {
    id: "pc",
    label: "PC",
    categoryId: 4000,
    description: "Games, ISOs & software",
  },
  {
    id: "books",
    label: "Books",
    categoryId: 7000,
    description: "EBooks, comics & mags",
  },
  {
    id: "console",
    label: "Console",
    categoryId: 1000,
    description: "PS, Switch & Xbox releases",
  },
  {
    id: "all",
    label: "All Latest",
    categoryId: null,
    description: "Fresh uploads everywhere",
  },
] as const;

export function formatBrowseLabel(
  categories: readonly number[],
  dynamicLabels?: ReadonlyMap<number, string>
): string {
  if (categories.length === 0) {
    return "Latest releases";
  }
  const labels = categories.map((id) =>
    getTorznabCategoryLabel(id, dynamicLabels)
  );
  if (labels.length === 1) {
    return `Latest releases in ${labels[0]}`;
  }
  return `Latest releases in ${labels.slice(0, 2).join(", ")}${
    labels.length > 2 ? ` +${labels.length - 2}` : ""
  }`;
}

export interface StructuredSearchParams {
  searchType: SearchType;
  imdbId: string;
  tmdbId: string;
  tvdbId: string;
  season: string;
  ep: string;
  year: string;
}

export const DEFAULT_STRUCTURED_SEARCH: StructuredSearchParams = {
  searchType: "search",
  imdbId: "",
  tmdbId: "",
  tvdbId: "",
  season: "",
  ep: "",
  year: "",
};

export const DEFAULT_STRUCTURED_SEARCH_PARAMS = DEFAULT_STRUCTURED_SEARCH;

export function normalizeImdbId(
  raw: string | number | null | undefined
): string {
  if (raw === null || raw === undefined) return "";

  let rawDigits: string;
  if (typeof raw === "number") {
    if (!Number.isInteger(raw) || raw <= 0) return "";
    rawDigits = String(raw);
  } else {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    const urlMatch = /imdb\.com\/title\/(tt\d{5,10})/i.exec(trimmed);
    const candidate = urlMatch?.[1] ?? trimmed;
    const match = /^(?:tt)?(\d+)$/i.exec(candidate);
    if (!match?.[1]) return "";
    rawDigits = match[1];
  }

  if (rawDigits.length < 5 || rawDigits.length > 10) {
    return "";
  }

  const stripped = rawDigits.replace(/^0+/, "");
  if (!stripped) {
    return "";
  }

  const canonicalDigits =
    stripped.length < 7 ? stripped.padStart(7, "0") : stripped;
  if (canonicalDigits.length > 10) {
    return "";
  }

  return `tt${canonicalDigits}`;
}

export function normalizePositiveIntString(
  raw: string,
  min: number,
  max: number
): string {
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return "";
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < min || num > max) return "";
  return String(num);
}

export function normalizeStructuredSearchParams(
  params?: Partial<StructuredSearchParams> | null
): StructuredSearchParams {
  if (!params) return { ...DEFAULT_STRUCTURED_SEARCH };
  const searchType: SearchType =
    params.searchType === "movie" || params.searchType === "tvsearch"
      ? params.searchType
      : "search";
  const imdbId = normalizeImdbId(params.imdbId ?? "");
  const tmdbId = normalizePositiveIntString(params.tmdbId ?? "", 1, 999999999);
  const tvdbId = normalizePositiveIntString(params.tvdbId ?? "", 1, 999999999);
  const season = normalizePositiveIntString(params.season ?? "", 0, 9999);
  const ep = normalizePositiveIntString(params.ep ?? "", 0, 99999);
  const year = normalizePositiveIntString(params.year ?? "", 1870, 2100);
  return { searchType, imdbId, tmdbId, tvdbId, season, ep, year };
}

export function hasStructuredMediaId(
  params?: Partial<StructuredSearchParams> | null
): boolean {
  const norm = normalizeStructuredSearchParams(params);
  return Boolean(norm.imdbId || norm.tmdbId || norm.tvdbId);
}

export function hasAnyStructuredParam(
  params?: Partial<StructuredSearchParams> | null
): boolean {
  const norm = normalizeStructuredSearchParams(params);
  return Boolean(
    norm.searchType !== "search" ||
    norm.imdbId ||
    norm.tmdbId ||
    norm.tvdbId ||
    norm.season ||
    norm.ep ||
    norm.year
  );
}

export const hasStructuredSearchParams = hasAnyStructuredParam;

export function isStructuredSearchSubmittable(
  query: string,
  params?: Partial<StructuredSearchParams> | null
): boolean {
  return Boolean(query.trim()) || hasStructuredMediaId(params);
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
  publishAge: PublishAgePreset | null;
  trackerType: TrackerTypeFilter | null;
}

export const DEFAULT_FACET_FILTERS: StructuredFacetFilters = {
  hideDead: false,
  hideInClient: false,
  minSeeders: null,
  sizePreset: null,
  minGB: null,
  maxGB: null,
  qualities: [],
  codecs: [],
  sources: [],
  hdr: [],
  year: null,
  freeleechOnly: false,
  seasons: [],
  episodes: [],
  tvMode: null,
  audio: [],
  languages: [],
  audioFlags: [],
  editions: [],
  releaseGroups: [],
  publishAge: null,
  trackerType: null,
};

export interface TorznabCategoryOption {
  id: number;
  label: string;
}

export interface TorznabCategoryGroup {
  id: number;
  label: string;
  subcategories: readonly TorznabCategoryOption[];
}

export const MAX_TORZNAB_CATEGORIES = 50;

export const TORZNAB_CATEGORIES: readonly TorznabCategoryOption[] = [
  { id: 2000, label: "Movies" },
  { id: 5000, label: "TV" },
  { id: 3000, label: "Audio" },
  { id: 4000, label: "PC" },
  { id: 7000, label: "Books" },
  { id: 1000, label: "Console" },
  { id: 8000, label: "Other" },
] as const;

export const TORZNAB_CATEGORY_GROUPS: readonly TorznabCategoryGroup[] = [
  {
    id: 2000,
    label: "Movies",
    subcategories: [
      { id: 2040, label: "Movies HD" },
      { id: 2045, label: "Movies UHD" },
      { id: 2050, label: "Movies BluRay" },
      { id: 2030, label: "Movies SD" },
      { id: 2010, label: "Movies Foreign" },
      { id: 2060, label: "Movies 3D" },
    ],
  },
  {
    id: 5000,
    label: "TV",
    subcategories: [
      { id: 5040, label: "TV HD" },
      { id: 5045, label: "TV UHD" },
      { id: 5070, label: "TV Anime" },
      { id: 5030, label: "TV SD" },
      { id: 5080, label: "TV Documentary" },
      { id: 5060, label: "TV Sport" },
    ],
  },
  {
    id: 3000,
    label: "Audio",
    subcategories: [
      { id: 3040, label: "Audio Lossless" },
      { id: 3010, label: "Audio MP3" },
      { id: 3030, label: "Audio Audiobook" },
      { id: 3020, label: "Audio Video" },
    ],
  },
  {
    id: 4000,
    label: "PC",
    subcategories: [
      { id: 4050, label: "PC Games" },
      { id: 4020, label: "PC ISO" },
      { id: 4030, label: "PC Mac" },
      { id: 4070, label: "PC Mobile" },
    ],
  },
  {
    id: 7000,
    label: "Books",
    subcategories: [
      { id: 7020, label: "Books EBook" },
      { id: 7030, label: "Books Comics" },
      { id: 7010, label: "Books Mags" },
    ],
  },
  {
    id: 1000,
    label: "Console",
    subcategories: [
      { id: 1180, label: "Console PS4" },
      { id: 1030, label: "Console Switch" },
      { id: 1040, label: "Console Xbox" },
    ],
  },
  {
    id: 8000,
    label: "Other",
    subcategories: [{ id: 8010, label: "Other Misc" }],
  },
] as const;

export const ALL_TORZNAB_CATEGORY_LABELS = new Map<number, string>(
  TORZNAB_CATEGORY_GROUPS.flatMap((group) => [
    [group.id, group.label] as [number, string],
    ...group.subcategories.map(
      (sub) => [sub.id, sub.label] as [number, string]
    ),
  ])
);

export function getTorznabCategoryLabel(
  id: number,
  dynamicLabels?: ReadonlyMap<number, string>
): string {
  return (
    dynamicLabels?.get(id) ??
    ALL_TORZNAB_CATEGORY_LABELS.get(id) ??
    `Category ${id}`
  );
}

export const VALID_TORZNAB_CATEGORY_IDS = new Set<number>(
  ALL_TORZNAB_CATEGORY_LABELS.keys()
);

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
