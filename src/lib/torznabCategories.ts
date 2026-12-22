import type {
  BrowseCategoryShelfItem,
  TorznabCategoryGroup,
} from "@/types/search";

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

export const MAX_TORZNAB_CATEGORIES = 50;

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
