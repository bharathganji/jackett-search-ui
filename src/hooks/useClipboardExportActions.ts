import { useCallback } from "react";

import { getPrimaryMagnetUri } from "@/lib/resultNormalizer";
import { toast } from "@/lib/toast";
import type { JackettSearchResult } from "@/types/search";

export function useClipboardExportActions() {
  const handleCopy = useCallback(
    (type: "magnet" | "source" | "infohash", content: string) => {
      navigator.clipboard.writeText(content).then(
        () => {
          const label = type === "infohash" ? "InfoHash" : `${type} link`;
          toast.success(`Copied ${label} to clipboard`);
        },
        () => {
          const label = type === "infohash" ? "InfoHash" : `${type} link`;
          toast.error(`Failed to copy ${label} to clipboard`);
        }
      );
    },
    []
  );

  const handleBulkCopyMagnets = useCallback((items: JackettSearchResult[]) => {
    const magnets: string[] = [];
    let skipped = 0;
    for (const item of items) {
      const magnet = getPrimaryMagnetUri(item);
      if (magnet) {
        magnets.push(magnet);
      } else {
        skipped++;
      }
    }

    if (magnets.length === 0) {
      toast.error("No magnet links available in selected items");
      return;
    }

    navigator.clipboard.writeText(magnets.join("\n")).then(
      () => {
        const skippedSuffix =
          skipped > 0
            ? ` (${skipped} non-magnet item${skipped === 1 ? "" : "s"} skipped)`
            : "";
        const msg = `Copied ${magnets.length} magnet link${magnets.length === 1 ? "" : "s"}${skippedSuffix}`;
        toast.success(msg);
      },
      () => {
        toast.error("Failed to copy magnet links to clipboard");
      }
    );
  }, []);

  const handleExportMagnetsTxt = useCallback(
    (items: JackettSearchResult[], filename = "jackett-magnets.txt") => {
      const magnets: string[] = [];
      let skipped = 0;
      for (const item of items) {
        const magnet = getPrimaryMagnetUri(item);
        if (magnet) {
          magnets.push(magnet);
        } else {
          skipped++;
        }
      }

      if (magnets.length === 0) {
        toast.error("No magnet links available to export");
        return;
      }

      const blob = new Blob([`${magnets.join("\n")}\n`], {
        type: "text/plain;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      const skippedSuffix = skipped > 0 ? ` (${skipped} skipped)` : "";
      toast.success(
        `Exported ${magnets.length} magnet link${magnets.length === 1 ? "" : "s"}${skippedSuffix}`
      );
    },
    []
  );

  const handleCopySearchLink = useCallback((): Promise<boolean> => {
    const href = typeof window !== "undefined" ? window.location.href : "";
    if (!href) return Promise.resolve(false);
    return navigator.clipboard.writeText(href).then(
      () => {
        toast.success("Copied search link to clipboard");
        return true;
      },
      () => {
        toast.error("Failed to copy search link");
        return false;
      }
    );
  }, []);

  return {
    handleCopy,
    handleBulkCopyMagnets,
    handleExportMagnetsTxt,
    handleCopySearchLink,
  };
}
