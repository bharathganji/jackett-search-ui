export type DiskCapacityLevel = "unknown" | "ok" | "tight" | "insufficient";

export interface DiskCapacityAssessment {
  level: DiskCapacityLevel;
  requiredBytes: number;
  freeSpaceBytes: number | null;
  remainingBytes: number | null;
  deficitBytes: number;
  usagePercent: number | null;
  requiresConfirmation: boolean;
}

const FIVE_GIB = 5 * 1024 * 1024 * 1024;

export function sumResultBytes(
  results: readonly { Size?: string | number | undefined }[]
): number {
  let total = 0;
  for (const item of results) {
    const raw =
      typeof item.Size === "number"
        ? item.Size
        : typeof item.Size === "string"
          ? Number(item.Size)
          : NaN;
    if (Number.isFinite(raw) && raw > 0) {
      total += raw;
    }
  }
  return total;
}

export function assessDiskCapacity(
  requiredBytes: number,
  freeSpaceBytes: number | null | undefined
): DiskCapacityAssessment {
  const safeRequired =
    typeof requiredBytes === "number" &&
    Number.isFinite(requiredBytes) &&
    requiredBytes > 0
      ? requiredBytes
      : 0;

  const safeFree =
    typeof freeSpaceBytes === "number" &&
    Number.isFinite(freeSpaceBytes) &&
    freeSpaceBytes >= 0
      ? freeSpaceBytes
      : null;

  if (safeFree === null || safeRequired <= 0) {
    return {
      level: "unknown",
      requiredBytes: safeRequired,
      freeSpaceBytes: safeFree,
      remainingBytes: safeFree,
      deficitBytes: 0,
      usagePercent: null,
      requiresConfirmation: false,
    };
  }

  if (safeRequired > safeFree) {
    return {
      level: "insufficient",
      requiredBytes: safeRequired,
      freeSpaceBytes: safeFree,
      remainingBytes: safeFree - safeRequired,
      deficitBytes: safeRequired - safeFree,
      usagePercent: 100,
      requiresConfirmation: true,
    };
  }

  const remainingBytes = safeFree - safeRequired;
  const usagePercent =
    safeFree > 0
      ? Math.min(100, Math.round((safeRequired / safeFree) * 100))
      : 0;
  const tightThreshold = Math.max(safeFree * 0.1, FIVE_GIB);
  const isTight = remainingBytes < tightThreshold || usagePercent >= 85;

  return {
    level: isTight ? "tight" : "ok",
    requiredBytes: safeRequired,
    freeSpaceBytes: safeFree,
    remainingBytes,
    deficitBytes: 0,
    usagePercent,
    requiresConfirmation: false,
  };
}
