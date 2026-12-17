import { useCallback, useRef } from "react";

import type { JackettSearchResult } from "../types/search";

interface CacheEntry {
  results: JackettSearchResult[];
  timestamp: number;
  query: string;
}

const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes
const MAX_CACHE_SIZE = 20; // Maximum number of cached queries

export function useSearchCache() {
  const cacheRef = useRef<Map<string, CacheEntry>>(new Map());

  const getCachedResults = useCallback(
    (query: string): JackettSearchResult[] | null => {
      const normalizedQuery = query.toLowerCase().trim();
      const cached = cacheRef.current.get(normalizedQuery);

      if (!cached) {
        return null;
      }

      // Check if cache is still valid
      const now = Date.now();
      if (now - cached.timestamp > CACHE_DURATION) {
        cacheRef.current.delete(normalizedQuery);
        return null;
      }

      return cached.results;
    },
    []
  );

  const setCachedResults = useCallback(
    (query: string, results: JackettSearchResult[]) => {
      const normalizedQuery = query.toLowerCase().trim();
      const cache = cacheRef.current;
      const now = Date.now();

      if (cache.has(normalizedQuery)) {
        // Refresh existing key in place (delete + re-insert updates Map order)
        cache.delete(normalizedQuery);
      } else if (cache.size >= MAX_CACHE_SIZE) {
        // Purge expired entries first
        for (const [key, entry] of cache.entries()) {
          if (now - entry.timestamp > CACHE_DURATION) {
            cache.delete(key);
          }
        }

        // Evict oldest entry by Map insertion order if still at capacity
        while (cache.size >= MAX_CACHE_SIZE) {
          const oldestKey = cache.keys().next().value;
          if (oldestKey === undefined) break;
          cache.delete(oldestKey);
        }
      }

      cache.set(normalizedQuery, {
        results: [...results], // Create a copy to avoid mutations
        timestamp: now,
        query: normalizedQuery,
      });
    },
    []
  );

  const clearCache = useCallback(() => {
    cacheRef.current.clear();
  }, []);

  const getCacheStats = useCallback(() => {
    const now = Date.now();
    let validEntries = 0;
    let expiredEntries = 0;

    for (const entry of cacheRef.current.values()) {
      if (now - entry.timestamp > CACHE_DURATION) {
        expiredEntries++;
      } else {
        validEntries++;
      }
    }

    return {
      totalEntries: cacheRef.current.size,
      validEntries,
      expiredEntries,
      maxSize: MAX_CACHE_SIZE,
    };
  }, []);

  const cleanExpiredEntries = useCallback(() => {
    const now = Date.now();
    const keysToDelete: string[] = [];

    for (const [key, entry] of cacheRef.current.entries()) {
      if (now - entry.timestamp > CACHE_DURATION) {
        keysToDelete.push(key);
      }
    }

    keysToDelete.forEach((key) => cacheRef.current.delete(key));
    return keysToDelete.length;
  }, []);

  return {
    getCachedResults,
    setCachedResults,
    clearCache,
    getCacheStats,
    cleanExpiredEntries,
  };
}
