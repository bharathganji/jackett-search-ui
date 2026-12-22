/**
 * Pure formatting and conversion helpers for per-torrent seeding and speed limits,
 * matching backend validator bounds in jackett-python (ratio_limit >= -2.0,
 * seeding_time_limit >= -2 int minutes, download_limit/upload_limit >= -1 int bytes/s).
 */
import { formatTransferSpeed } from "./downloadQueueUtils";

export const BYTES_PER_MIB = 1024 * 1024;
export const SHARE_LIMIT_GLOBAL_DEFAULT = -2;
export const LIMIT_UNLIMITED = 0;

export function mbPerSecToBytesPerSec(mbPerSec: number): number {
  return Math.round(mbPerSec * BYTES_PER_MIB);
}

export function bytesPerSecToMbPerSecInput(
  bytesPerSec: number | null | undefined
): string {
  if (
    typeof bytesPerSec !== "number" ||
    !Number.isFinite(bytesPerSec) ||
    bytesPerSec <= 0
  ) {
    return "";
  }
  const mb = bytesPerSec / BYTES_PER_MIB;
  const rounded = Math.round(mb * 100) / 100;
  return String(rounded);
}

export function parseNonNegativeFloatInput(
  raw: string
): { valid: true; value: number | null } | { valid: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, value: null };
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) {
    return { valid: false, error: "Must be 0 or greater" };
  }
  return { valid: true, value: num };
}

export function parseNonNegativeIntInput(
  raw: string
): { valid: true; value: number | null } | { valid: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, value: null };
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0 || !Number.isInteger(num)) {
    return { valid: false, error: "Must be a whole number >= 0" };
  }
  return { valid: true, value: num };
}

export function convertMinSeedTimeSecondsToMinutes(
  seconds: number | null | undefined
): number | null {
  if (
    typeof seconds !== "number" ||
    !Number.isFinite(seconds) ||
    seconds <= 0
  ) {
    return null;
  }
  return Math.ceil(seconds / 60);
}

export function formatSeedingDuration(
  seconds: number | null | undefined
): string | null {
  if (
    typeof seconds !== "number" ||
    !Number.isFinite(seconds) ||
    seconds <= 0
  ) {
    return null;
  }
  const totalMinutes = Math.floor(seconds / 60);
  if (totalMinutes < 1) return "Seed <1m";
  if (totalMinutes < 60) return `Seed ${totalMinutes}m`;
  const totalHours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;
  if (totalHours < 24) {
    return remMinutes > 0
      ? `Seed ${totalHours}h ${remMinutes}m`
      : `Seed ${totalHours}h`;
  }
  const days = Math.floor(totalHours / 24);
  const remHours = totalHours % 24;
  return remHours > 0 ? `Seed ${days}d ${remHours}h` : `Seed ${days}d`;
}

export function formatSeedTimeLimitBadge(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    if (hours >= 24 && hours % 24 === 0) {
      return `${hours / 24}d`;
    }
    return `${hours}h`;
  }
  const hours = Math.floor(minutes / 60);
  const remMins = minutes % 60;
  return `${hours}h ${remMins}m`;
}

export function formatSpeedCapBadge(
  prefix: "DL cap" | "UL cap",
  bytesPerSec: number
): string {
  return `${prefix} ${formatTransferSpeed(bytesPerSec)}`;
}

export function formatRatioLimitBadge(ratio: number): string {
  const formatted = Number.isInteger(ratio)
    ? String(ratio)
    : String(Math.round(ratio * 100) / 100);
  return `Ratio ${formatted}x`;
}

export type TorrentLimitFieldKey =
  "ratio" | "seedTime" | "downloadLimit" | "uploadLimit";

export type TorrentLimitFieldErrors = Partial<
  Record<TorrentLimitFieldKey, string>
>;

export interface TouchedLimitInputs {
  ratio?: { touched: boolean; value: string } | undefined;
  seedTime?: { touched: boolean; value: string } | undefined;
  downloadLimit?: { touched: boolean; value: string } | undefined;
  uploadLimit?: { touched: boolean; value: string } | undefined;
}

export interface TorrentLimitPayloadPatch {
  ratio_limit?: number | undefined;
  seeding_time_limit?: number | undefined;
  download_limit?: number | undefined;
  upload_limit?: number | undefined;
}

export function buildTorrentLimitUpdates(
  inputs: TouchedLimitInputs
):
  | { valid: true; patch: TorrentLimitPayloadPatch; hasChanges: boolean }
  | { valid: false; error: string; fieldErrors: TorrentLimitFieldErrors } {
  const patch: TorrentLimitPayloadPatch = {};
  const fieldErrors: TorrentLimitFieldErrors = {};
  let firstError: string | null = null;
  let hasChanges = false;

  if (inputs.ratio?.touched) {
    const parsed = parseNonNegativeFloatInput(inputs.ratio.value);
    if (!parsed.valid) {
      fieldErrors.ratio = parsed.error;
      firstError ??= `Ratio limit: ${parsed.error}`;
    } else {
      patch.ratio_limit =
        parsed.value === null ? SHARE_LIMIT_GLOBAL_DEFAULT : parsed.value;
      hasChanges = true;
    }
  }
  if (inputs.seedTime?.touched) {
    const parsed = parseNonNegativeIntInput(inputs.seedTime.value);
    if (!parsed.valid) {
      fieldErrors.seedTime = parsed.error;
      firstError ??= `Seed time: ${parsed.error}`;
    } else {
      patch.seeding_time_limit =
        parsed.value === null ? SHARE_LIMIT_GLOBAL_DEFAULT : parsed.value;
      hasChanges = true;
    }
  }
  if (inputs.downloadLimit?.touched) {
    const parsed = parseNonNegativeFloatInput(inputs.downloadLimit.value);
    if (!parsed.valid) {
      fieldErrors.downloadLimit = parsed.error;
      firstError ??= `Download limit: ${parsed.error}`;
    } else {
      patch.download_limit =
        parsed.value === null
          ? LIMIT_UNLIMITED
          : mbPerSecToBytesPerSec(parsed.value);
      hasChanges = true;
    }
  }
  if (inputs.uploadLimit?.touched) {
    const parsed = parseNonNegativeFloatInput(inputs.uploadLimit.value);
    if (!parsed.valid) {
      fieldErrors.uploadLimit = parsed.error;
      firstError ??= `Upload limit: ${parsed.error}`;
    } else {
      patch.upload_limit =
        parsed.value === null
          ? LIMIT_UNLIMITED
          : mbPerSecToBytesPerSec(parsed.value);
      hasChanges = true;
    }
  }

  if (firstError !== null) {
    return { valid: false, error: firstError, fieldErrors };
  }

  return { valid: true, patch, hasChanges };
}
