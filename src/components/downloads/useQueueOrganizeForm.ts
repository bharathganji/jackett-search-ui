import { useState } from "react";

import type {
  DownloadClientInfo,
  DownloadTorrentMetadataRequest,
} from "@/lib/api";
import {
  type TorrentLimitFieldErrors,
  type TorrentLimitFieldKey,
  buildTorrentLimitUpdates,
  bytesPerSecToMbPerSecInput,
} from "@/lib/torrentLimits";

export function parseTagInput(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    )
  );
}

interface UseQueueOrganizeFormOptions {
  client?: DownloadClientInfo | undefined;
  hashes: string[];
  initialCategory?: string | null | undefined;
  initialSavePath?: string | null | undefined;
  initialRatioLimit?: number | null | undefined;
  initialSeedingTimeLimit?: number | null | undefined;
  initialDownloadLimit?: number | null | undefined;
  initialUploadLimit?: number | null | undefined;
  disabled: boolean;
  onUpdateMetadata: (
    payload: Omit<DownloadTorrentMetadataRequest, "client_id">
  ) => Promise<boolean>;
  onClose: () => void;
}

export function useQueueOrganizeForm({
  client,
  hashes,
  initialCategory = "",
  initialSavePath = "",
  initialRatioLimit = null,
  initialSeedingTimeLimit = null,
  initialDownloadLimit = null,
  initialUploadLimit = null,
  disabled,
  onUpdateMetadata,
  onClose,
}: UseQueueOrganizeFormOptions) {
  const [category, setCategory] = useState(initialCategory ?? "");
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [addTagsInput, setAddTagsInput] = useState("");
  const [removeTagsInput, setRemoveTagsInput] = useState("");
  const [savePath, setSavePath] = useState(initialSavePath ?? "");
  const [savePathTouched, setSavePathTouched] = useState(false);
  const [limits, setLimits] = useState(() => ({
    ratio:
      initialRatioLimit && initialRatioLimit > 0
        ? String(initialRatioLimit)
        : "",
    ratioTouched: false,
    seedTime:
      initialSeedingTimeLimit && initialSeedingTimeLimit > 0
        ? String(initialSeedingTimeLimit)
        : "",
    seedTimeTouched: false,
    dl: bytesPerSecToMbPerSecInput(initialDownloadLimit),
    dlTouched: false,
    ul: bytesPerSecToMbPerSecInput(initialUploadLimit),
    ulTouched: false,
  }));
  const [limitsErrors, setLimitsErrors] = useState<TorrentLimitFieldErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const supportsCategories = client?.supports_categories ?? false;
  const supportsTags = client?.supports_tags ?? false;
  const supportsSavePath = client?.supports_save_path ?? true;
  const isBusy = disabled || submitting;

  const updateLimit = (
    field: "ratio" | "seedTime" | "dl" | "ul",
    errorKey: TorrentLimitFieldKey,
    value: string
  ) => {
    setLimits((p) => ({ ...p, [field]: value, [`${field}Touched`]: true }));
    setLimitsErrors((prev) =>
      prev[errorKey] ? { ...prev, [errorKey]: undefined } : prev
    );
  };

  const appendTag = (
    current: string,
    setter: (v: string) => void,
    tag: string
  ) => {
    const existing = parseTagInput(current);
    if (!existing.includes(tag)) {
      setter([...existing, tag].join(", "));
    }
  };

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBusy || hashes.length === 0) return;

    const addTags = supportsTags ? parseTagInput(addTagsInput) : [];
    const removeTags = supportsTags ? parseTagInput(removeTagsInput) : [];

    const payload: Omit<DownloadTorrentMetadataRequest, "client_id"> = {
      hashes,
    };
    let hasChanges = false;
    setLimitsErrors({});

    if (supportsCategories && categoryTouched) {
      payload.category = category.trim();
      hasChanges = true;
    }
    if (supportsTags && addTags.length > 0) {
      payload.add_tags = addTags;
      hasChanges = true;
    }
    if (supportsTags && removeTags.length > 0) {
      payload.remove_tags = removeTags;
      hasChanges = true;
    }
    if (supportsSavePath && savePathTouched && savePath.trim()) {
      payload.save_path = savePath.trim();
      hasChanges = true;
    }
    const limitResult = buildTorrentLimitUpdates({
      ratio: { touched: limits.ratioTouched, value: limits.ratio },
      seedTime: { touched: limits.seedTimeTouched, value: limits.seedTime },
      downloadLimit: { touched: limits.dlTouched, value: limits.dl },
      uploadLimit: { touched: limits.ulTouched, value: limits.ul },
    });
    if (!limitResult.valid) {
      setLimitsErrors(limitResult.fieldErrors);
      return;
    }
    if (limitResult.hasChanges) {
      Object.assign(payload, limitResult.patch);
      hasChanges = true;
    }

    if (!hasChanges) {
      onClose();
      return;
    }

    setSubmitting(true);
    try {
      const ok = await onUpdateMetadata(payload);
      if (ok) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return {
    category,
    setCategory,
    setCategoryTouched,
    addTagsInput,
    setAddTagsInput,
    removeTagsInput,
    setRemoveTagsInput,
    savePath,
    setSavePath,
    setSavePathTouched,
    limits,
    limitsErrors,
    isBusy,
    supportsCategories,
    supportsTags,
    supportsSavePath,
    updateLimit,
    appendTag,
    handleApply,
  };
}
