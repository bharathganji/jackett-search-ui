/**
 * Pretty-format byte sizes into GB, MB, or KB strings.
 */
export const convertSizeToGB = (size: number | string): string => {
  if (!size) return "N/A";
  const bytes = typeof size === "string" ? parseFloat(size) : size;
  if (isNaN(bytes)) return "N/A";

  if (bytes > 1024 * 1024 * 1024) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  if (bytes > 1024 * 1024) return `${(bytes / 1024 ** 2).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(2)} KB`;
};
