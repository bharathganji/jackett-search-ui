import { useCallback, useMemo } from "react";

import {
  BUILT_IN_QUALITY_PROFILES,
  MAX_CUSTOM_QUALITY_PROFILES,
  type QualityProfile,
  type QualityProfileWeights,
  cloneQualityProfileWeights,
  normalizeCustomQualityProfile,
  resolveQualityProfile,
} from "@/lib/qualityProfiles";
import type { QualityPresetId } from "@/types/search";

import { useLocalStorage } from "./usePersistentState";

export const CUSTOM_QUALITY_PROFILES_STORAGE_KEY =
  "jackett-custom-quality-profiles";

function sanitizeCustomProfiles(raw: unknown): QualityProfile[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const valid: QualityProfile[] = [];
  for (const item of raw) {
    const normalized = normalizeCustomQualityProfile(item);
    if (!normalized || seen.has(normalized.id)) continue;
    seen.add(normalized.id);
    valid.push(normalized);
    if (valid.length >= MAX_CUSTOM_QUALITY_PROFILES) break;
  }
  return valid;
}

function generateCustomProfileId(): string {
  const suffix =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return `custom-${suffix}`;
}

export function useQualityProfiles() {
  const [rawCustom, setRawCustom] = useLocalStorage<QualityProfile[]>(
    CUSTOM_QUALITY_PROFILES_STORAGE_KEY,
    [],
    { sanitize: sanitizeCustomProfiles }
  );

  const customProfiles = useMemo<QualityProfile[]>(
    () => sanitizeCustomProfiles(rawCustom),
    [rawCustom]
  );

  const allProfiles = useMemo<QualityProfile[]>(
    () => [...BUILT_IN_QUALITY_PROFILES, ...customProfiles],
    [customProfiles]
  );

  const resolveProfile = useCallback(
    (id: QualityPresetId): QualityProfile =>
      resolveQualityProfile(id, customProfiles),
    [customProfiles]
  );

  const duplicateProfile = useCallback(
    (sourceId: QualityPresetId, label?: string): QualityProfile | null => {
      if (customProfiles.length >= MAX_CUSTOM_QUALITY_PROFILES) {
        return null;
      }
      const source = resolveQualityProfile(sourceId, customProfiles);
      const nextLabel = (label?.trim() || `${source.label} Copy`).slice(0, 40);
      const created: QualityProfile = {
        id: generateCustomProfileId(),
        label: nextLabel,
        shortLabel: nextLabel.slice(0, 24),
        description: source.description,
        builtIn: false,
        weights: cloneQualityProfileWeights(source.weights),
      };
      setRawCustom((prev) => {
        const current = sanitizeCustomProfiles(prev);
        if (current.length >= MAX_CUSTOM_QUALITY_PROFILES) return current;
        return [...current, created];
      });
      return created;
    },
    [customProfiles, setRawCustom]
  );

  const createProfile = useCallback(
    (input: {
      label: string;
      description?: string;
      weights?: QualityProfileWeights;
    }): QualityProfile | null => {
      const trimmedLabel = input.label.trim().slice(0, 40);
      if (
        !trimmedLabel ||
        customProfiles.length >= MAX_CUSTOM_QUALITY_PROFILES
      ) {
        return null;
      }
      const created: QualityProfile = {
        id: generateCustomProfileId(),
        label: trimmedLabel,
        shortLabel: trimmedLabel.slice(0, 24),
        description: (input.description ?? "").trim().slice(0, 140),
        builtIn: false,
        weights: cloneQualityProfileWeights(
          input.weights ?? BUILT_IN_QUALITY_PROFILES[0]!.weights
        ),
      };
      setRawCustom((prev) => {
        const current = sanitizeCustomProfiles(prev);
        if (current.length >= MAX_CUSTOM_QUALITY_PROFILES) return current;
        return [...current, created];
      });
      return created;
    },
    [customProfiles.length, setRawCustom]
  );

  const updateProfile = useCallback(
    (
      id: string,
      patch: {
        label?: string;
        description?: string;
        weights?: QualityProfileWeights;
      }
    ) => {
      setRawCustom((prev) =>
        sanitizeCustomProfiles(prev).map((profile) => {
          if (profile.id !== id) return profile;
          const nextLabel =
            patch.label !== undefined
              ? patch.label.trim().slice(0, 40) || profile.label
              : profile.label;
          return {
            ...profile,
            label: nextLabel,
            shortLabel: nextLabel.slice(0, 24),
            description:
              patch.description !== undefined
                ? patch.description.trim().slice(0, 140)
                : profile.description,
            weights:
              patch.weights !== undefined
                ? cloneQualityProfileWeights(patch.weights)
                : profile.weights,
          };
        })
      );
    },
    [setRawCustom]
  );

  const deleteProfile = useCallback(
    (id: string) => {
      setRawCustom((prev) =>
        sanitizeCustomProfiles(prev).filter((p) => p.id !== id)
      );
    },
    [setRawCustom]
  );

  const importCustomProfiles = useCallback(
    (incoming: QualityProfile[], mode: "merge" | "replace"): number => {
      let importedCount = 0;
      setRawCustom((prev) => {
        const sanitizedIncoming = sanitizeCustomProfiles(incoming);
        if (mode === "replace") {
          importedCount = sanitizedIncoming.length;
          return sanitizedIncoming;
        }
        const current = sanitizeCustomProfiles(prev);
        const seen = new Set(current.map((p) => p.id));
        const merged = [...current];
        let added = 0;
        for (const item of sanitizedIncoming) {
          if (merged.length >= MAX_CUSTOM_QUALITY_PROFILES) break;
          if (seen.has(item.id)) continue;
          seen.add(item.id);
          merged.push(item);
          added += 1;
        }
        importedCount = added;
        return merged;
      });
      return importedCount;
    },
    [setRawCustom]
  );

  return {
    customProfiles,
    allProfiles,
    resolveProfile,
    createProfile,
    duplicateProfile,
    updateProfile,
    deleteProfile,
    importCustomProfiles,
  };
}
