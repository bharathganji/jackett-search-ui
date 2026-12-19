import { useCallback, useMemo, useState } from "react";

import { getParsedRelease } from "@/lib/releaseParser";
import { getNormalizedFields } from "@/lib/searchScoring";
import type { JackettSearchResult } from "@/types/search";

import { useLocalStorage } from "./usePersistentState";

export const RELEASE_RULES_STORAGE_KEY = "jackett-release-rules";
export const MAX_RELEASE_RULE_ENTRIES = 100;

export interface ReleaseRules {
  blockedGroups: string[];
  blockedKeywords: string[];
}

export const DEFAULT_RELEASE_RULES: ReleaseRules = {
  blockedGroups: [],
  blockedKeywords: [],
};

function normalizeRuleList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim().slice(0, 48);
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    result.push(trimmed);
    if (result.length >= MAX_RELEASE_RULE_ENTRIES) break;
  }
  return result;
}

export function normalizeReleaseRules(raw: unknown): ReleaseRules {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { blockedGroups: [], blockedKeywords: [] };
  }
  const record = raw as Record<string, unknown>;
  return {
    blockedGroups: normalizeRuleList(record.blockedGroups),
    blockedKeywords: normalizeRuleList(record.blockedKeywords),
  };
}

export interface PreparedReleaseRules {
  blockedGroupsLower: ReadonlySet<string>;
  blockedKeywordsLower: readonly string[];
}

export function prepareReleaseRules(rules: ReleaseRules): PreparedReleaseRules {
  const blockedGroupsLower = new Set<string>();
  for (const g of rules.blockedGroups) {
    blockedGroupsLower.add(g.toLowerCase());
  }
  const blockedKeywordsLower = rules.blockedKeywords.map((kw) =>
    kw.toLowerCase()
  );
  return { blockedGroupsLower, blockedKeywordsLower };
}

export function isResultBlockedByRules(
  result: JackettSearchResult,
  rules: ReleaseRules,
  prepared?: PreparedReleaseRules
): boolean {
  if (prepared) {
    if (
      prepared.blockedGroupsLower.size === 0 &&
      prepared.blockedKeywordsLower.length === 0
    ) {
      return false;
    }

    if (prepared.blockedGroupsLower.size > 0) {
      const parsed = getParsedRelease(result);
      if (
        parsed.releaseGroup &&
        prepared.blockedGroupsLower.has(parsed.releaseGroup.toLowerCase())
      ) {
        return true;
      }
    }

    if (prepared.blockedKeywordsLower.length > 0) {
      const { titleLower } = getNormalizedFields(result);
      for (const kwLower of prepared.blockedKeywordsLower) {
        if (titleLower.includes(kwLower)) {
          return true;
        }
      }
    }

    return false;
  }

  if (rules.blockedGroups.length === 0 && rules.blockedKeywords.length === 0) {
    return false;
  }

  if (rules.blockedGroups.length > 0) {
    const parsed = getParsedRelease(result);
    if (parsed.releaseGroup) {
      const groupLower = parsed.releaseGroup.toLowerCase();
      if (rules.blockedGroups.some((g) => g.toLowerCase() === groupLower)) {
        return true;
      }
    }
  }

  if (rules.blockedKeywords.length > 0) {
    const { titleLower } = getNormalizedFields(result);
    for (const kw of rules.blockedKeywords) {
      if (titleLower.includes(kw.toLowerCase())) {
        return true;
      }
    }
  }

  return false;
}

export function useReleaseRules() {
  const [rawRules, setRawRules] = useLocalStorage<ReleaseRules>(
    RELEASE_RULES_STORAGE_KEY,
    DEFAULT_RELEASE_RULES,
    { sanitize: normalizeReleaseRules }
  );
  const [bypassRules, setBypassRules] = useState(false);

  const rules = useMemo(() => normalizeReleaseRules(rawRules), [rawRules]);

  const hasActiveRules =
    rules.blockedGroups.length > 0 || rules.blockedKeywords.length > 0;

  const addBlockedGroup = useCallback(
    (group: string): boolean => {
      const trimmed = group.trim().slice(0, 48);
      if (!trimmed) return false;
      let added = false;
      setRawRules((prev) => {
        const current = normalizeReleaseRules(prev);
        if (current.blockedGroups.length >= MAX_RELEASE_RULE_ENTRIES) {
          return current;
        }
        const lower = trimmed.toLowerCase();
        if (current.blockedGroups.some((g) => g.toLowerCase() === lower)) {
          return current;
        }
        added = true;
        return {
          ...current,
          blockedGroups: [...current.blockedGroups, trimmed],
        };
      });
      return added;
    },
    [setRawRules]
  );

  const removeBlockedGroup = useCallback(
    (group: string) => {
      const lower = group.trim().toLowerCase();
      setRawRules((prev) => {
        const current = normalizeReleaseRules(prev);
        return {
          ...current,
          blockedGroups: current.blockedGroups.filter(
            (g) => g.toLowerCase() !== lower
          ),
        };
      });
    },
    [setRawRules]
  );

  const addBlockedKeyword = useCallback(
    (keyword: string): boolean => {
      const trimmed = keyword.trim().slice(0, 48);
      if (!trimmed) return false;
      let added = false;
      setRawRules((prev) => {
        const current = normalizeReleaseRules(prev);
        if (current.blockedKeywords.length >= MAX_RELEASE_RULE_ENTRIES) {
          return current;
        }
        const lower = trimmed.toLowerCase();
        if (current.blockedKeywords.some((k) => k.toLowerCase() === lower)) {
          return current;
        }
        added = true;
        return {
          ...current,
          blockedKeywords: [...current.blockedKeywords, trimmed],
        };
      });
      return added;
    },
    [setRawRules]
  );

  const removeBlockedKeyword = useCallback(
    (keyword: string) => {
      const lower = keyword.trim().toLowerCase();
      setRawRules((prev) => {
        const current = normalizeReleaseRules(prev);
        return {
          ...current,
          blockedKeywords: current.blockedKeywords.filter(
            (k) => k.toLowerCase() !== lower
          ),
        };
      });
    },
    [setRawRules]
  );

  const clearRules = useCallback(() => {
    setRawRules(DEFAULT_RELEASE_RULES);
  }, [setRawRules]);

  const toggleBypassRules = useCallback(() => {
    setBypassRules((prev) => !prev);
  }, []);

  const importReleaseRules = useCallback(
    (incoming: ReleaseRules, mode: "merge" | "replace"): number => {
      const normalized = normalizeReleaseRules(incoming);
      let count = 0;
      setRawRules((prev) => {
        if (mode === "replace") {
          count =
            normalized.blockedGroups.length + normalized.blockedKeywords.length;
          return normalized;
        }
        const current = normalizeReleaseRules(prev);
        const mergedGroups = normalizeRuleList([
          ...current.blockedGroups,
          ...normalized.blockedGroups,
        ]);
        const mergedKeywords = normalizeRuleList([
          ...current.blockedKeywords,
          ...normalized.blockedKeywords,
        ]);
        count =
          mergedGroups.length -
          current.blockedGroups.length +
          (mergedKeywords.length - current.blockedKeywords.length);
        return {
          blockedGroups: mergedGroups,
          blockedKeywords: mergedKeywords,
        };
      });
      return count;
    },
    [setRawRules]
  );

  return {
    rules,
    blockedGroups: rules.blockedGroups,
    blockedKeywords: rules.blockedKeywords,
    hasActiveRules,
    bypassRules,
    setBypassRules,
    toggleBypassRules,
    addBlockedGroup,
    removeBlockedGroup,
    addBlockedKeyword,
    removeBlockedKeyword,
    clearRules,
    importReleaseRules,
  };
}
