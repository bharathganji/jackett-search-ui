import { Profiler } from "react";

import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DownloadsProvider } from "@/contexts/DownloadsContext";
import { StudioProvider } from "@/contexts/StudioContext";
import type { IndexerProfile } from "@/hooks/useIndexerProfiles";
import type { SavedSearchRecipe } from "@/hooks/useSavedSearches";
import type { JackettSearchResult } from "@/types/search";

import { JackettSubsystemsAndDrawers } from "./JackettSubsystemsAndDrawers";

describe("JackettSubsystemsAndDrawers", () => {
  it("does not re-render when resultsRef mutates while drawers are closed", () => {
    let renders = 0;
    const onCopy = vi.fn();
    const onBulkCopyMagnets = vi.fn();
    const onExportMagnetsTxt = vi.fn();
    const importProfiles = vi.fn(() => 0);
    const importSavedSearches = vi.fn(() => 0);
    const onSelectQualityPreset = vi.fn();
    const onNotifyInfo = vi.fn();
    const indexerProfiles: IndexerProfile[] = [];
    const savedSearches: SavedSearchRecipe[] = [];
    const resultsRef = { current: [] as JackettSearchResult[] };

    const tree = (
      <DownloadsProvider initialMounted={false}>
        <StudioProvider>
          <Profiler
            id="subsystems"
            onRender={() => {
              renders += 1;
            }}
          >
            <JackettSubsystemsAndDrawers
              searchPipelineMounted={false}
              onCopy={onCopy}
              onBulkCopyMagnets={onBulkCopyMagnets}
              onExportMagnetsTxt={onExportMagnetsTxt}
              indexerProfiles={indexerProfiles}
              importProfiles={importProfiles}
              savedSearches={savedSearches}
              importSavedSearches={importSavedSearches}
              qualityPreset="balanced_1080p"
              onSelectQualityPreset={onSelectQualityPreset}
              resultsRef={resultsRef}
              onNotifyInfo={onNotifyInfo}
            />
          </Profiler>
        </StudioProvider>
      </DownloadsProvider>
    );

    const { rerender } = render(tree);
    expect(renders).toBe(1);

    // Mutate resultsRef (as SSE batches do) and re-render with stable props
    resultsRef.current = [
      {
        Title: "Test.2024.1080p",
        IndexerId: "tracker",
        Size: 1024,
        Seeders: 5,
        Leechers: 1,
        InfoHash: "abc123",
        Year: 2024,
        Link: "",
        Details: "",
      },
    ];
    rerender(tree);
    expect(renders).toBe(1);
  });
});
