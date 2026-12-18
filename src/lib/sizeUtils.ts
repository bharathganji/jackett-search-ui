export const BYTES_PER_GB = 1024 ** 3;

export function parseSizeBytes(size: number | string): number {
  if (typeof size === "number") {
    return Number.isFinite(size) && size >= 0 ? size : 0;
  }
  const parsed = parseFloat(size);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}
