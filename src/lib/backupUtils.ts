import {
  type IndexerProfile,
  MAX_INDEXER_PROFILES,
  normalizeIndexerProfile,
} from "@/hooks/useIndexerProfiles";
import {
  MAX_SAVED_SEARCHES,
  type SavedSearchRecipe,
  normalizeSavedSearchRecipe,
} from "@/hooks/useSavedSearches";
import {
  MAX_SAVED_TORRENTS,
  type SavedTorrent,
  normalizeSavedTorrent,
} from "@/hooks/useSavedTorrents";
import { isValidQualityPreset } from "@/lib/qualityProfiles";
import { DEFAULT_QUALITY_PRESET, type QualityPresetId } from "@/types/search";

export const BACKUP_SCHEMA_VERSION = 1;

export interface JackettBackupPayload {
  version: number;
  exportedAt: string;
  indexerProfiles: IndexerProfile[];
  savedSearches: SavedSearchRecipe[];
  savedTorrents: SavedTorrent[];
  qualityPreset: QualityPresetId;
}

export interface ParsedBackupResult {
  ok: true;
  payload: JackettBackupPayload;
  warnings: string[];
}

export interface ParsedBackupError {
  ok: false;
  error: string;
}

export type BackupParseOutcome = ParsedBackupResult | ParsedBackupError;

export function buildBackupPayload(input: {
  indexerProfiles: IndexerProfile[];
  savedSearches: SavedSearchRecipe[];
  savedTorrents: SavedTorrent[];
  qualityPreset: QualityPresetId;
}): JackettBackupPayload {
  return {
    version: BACKUP_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    indexerProfiles: input.indexerProfiles.slice(0, MAX_INDEXER_PROFILES),
    savedSearches: input.savedSearches.slice(0, MAX_SAVED_SEARCHES),
    savedTorrents: input.savedTorrents.slice(0, MAX_SAVED_TORRENTS),
    qualityPreset: isValidQualityPreset(input.qualityPreset)
      ? input.qualityPreset
      : DEFAULT_QUALITY_PRESET,
  };
}

export function serializeBackupJson(payload: JackettBackupPayload): string {
  return `${JSON.stringify(payload, null, 2)}\n`;
}

export function parseBackupJson(rawText: string): BackupParseOutcome {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: "Invalid JSON file. Please select a valid backup export.",
    };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      ok: false,
      error: "Backup file must contain a JSON object.",
    };
  }

  const record = parsed as Record<string, unknown>;
  if (
    typeof record.version !== "number" ||
    !Number.isInteger(record.version) ||
    record.version < 1 ||
    record.version > BACKUP_SCHEMA_VERSION
  ) {
    return {
      ok: false,
      error: `Unsupported backup schema version (expected v${BACKUP_SCHEMA_VERSION}).`,
    };
  }

  const warnings: string[] = [];

  const rawProfiles = Array.isArray(record.indexerProfiles)
    ? record.indexerProfiles
    : [];
  const seenProfiles = new Set<string>();
  const indexerProfiles: IndexerProfile[] = [];
  for (const item of rawProfiles) {
    const normalized = normalizeIndexerProfile(item);
    if (!normalized || seenProfiles.has(normalized.id)) continue;
    seenProfiles.add(normalized.id);
    indexerProfiles.push(normalized);
    if (indexerProfiles.length >= MAX_INDEXER_PROFILES) break;
  }
  if (rawProfiles.length > indexerProfiles.length) {
    warnings.push(
      `Skipped ${rawProfiles.length - indexerProfiles.length} invalid or excess indexer profile(s).`
    );
  }

  const rawSearches = Array.isArray(record.savedSearches)
    ? record.savedSearches
    : [];
  const seenSearches = new Set<string>();
  const savedSearches: SavedSearchRecipe[] = [];
  for (const item of rawSearches) {
    const normalized = normalizeSavedSearchRecipe(item);
    if (!normalized || seenSearches.has(normalized.id)) continue;
    seenSearches.add(normalized.id);
    savedSearches.push(normalized);
    if (savedSearches.length >= MAX_SAVED_SEARCHES) break;
  }
  if (rawSearches.length > savedSearches.length) {
    warnings.push(
      `Skipped ${rawSearches.length - savedSearches.length} invalid or excess saved search(es).`
    );
  }

  const rawTorrents = Array.isArray(record.savedTorrents)
    ? record.savedTorrents
    : [];
  const seenTorrents = new Set<string>();
  const savedTorrents: SavedTorrent[] = [];
  for (const item of rawTorrents) {
    const normalized = normalizeSavedTorrent(item);
    if (!normalized || seenTorrents.has(normalized.savedKey)) continue;
    seenTorrents.add(normalized.savedKey);
    savedTorrents.push(normalized);
    if (savedTorrents.length >= MAX_SAVED_TORRENTS) break;
  }
  if (rawTorrents.length > savedTorrents.length) {
    warnings.push(
      `Skipped ${rawTorrents.length - savedTorrents.length} invalid or excess saved torrent(s).`
    );
  }

  const qualityPreset: QualityPresetId =
    typeof record.qualityPreset === "string" &&
    isValidQualityPreset(record.qualityPreset)
      ? record.qualityPreset
      : DEFAULT_QUALITY_PRESET;

  return {
    ok: true,
    payload: {
      version: record.version,
      exportedAt:
        typeof record.exportedAt === "string"
          ? record.exportedAt
          : new Date().toISOString(),
      indexerProfiles,
      savedSearches,
      savedTorrents,
      qualityPreset,
    },
    warnings,
  };
}
