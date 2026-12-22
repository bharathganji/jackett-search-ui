import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { IndexerMetadataFilterBar } from "./IndexerMetadataFilterBar";

describe("IndexerMetadataFilterBar", () => {
  it("renders metadata filters, clear button, and live batch progress strip with cancel", async () => {
    const user = userEvent.setup();
    const onSelectType = vi.fn();
    const onSelectLanguage = vi.fn();
    const onSelectHealth = vi.fn();
    const onClearFilters = vi.fn();
    const onCancelBatchTest = vi.fn();

    render(
      <IndexerMetadataFilterBar
        typeOptions={[
          { value: "private", label: "Private", count: 3 },
          { value: "public", label: "Public", count: 2 },
        ]}
        languageOptions={[
          { value: "en-US", count: 4 },
          { value: "ja-JP", count: 1 },
        ]}
        healthCounts={{ healthy: 3, error: 1, cooldown: 1, probing: 0 }}
        totalWithHealth={5}
        selectedType="private"
        selectedLanguage={null}
        selectedHealth={null}
        isFiltered={true}
        onSelectType={onSelectType}
        onSelectLanguage={onSelectLanguage}
        onSelectHealth={onSelectHealth}
        onClearFilters={onClearFilters}
        batchState={{
          status: "running",
          progress: { completed: 2, total: 5, passed: 1, failed: 1 },
        }}
        onCancelBatchTest={onCancelBatchTest}
      />
    );

    await user.selectOptions(
      screen.getByRole("combobox", {
        name: /filter indexers by tracker type/i,
      }),
      "public"
    );
    expect(onSelectType).toHaveBeenCalledWith("public");

    await user.selectOptions(
      screen.getByRole("combobox", { name: /filter indexers by language/i }),
      "ja-JP"
    );
    expect(onSelectLanguage).toHaveBeenCalledWith("ja-JP");

    await user.selectOptions(
      screen.getByRole("combobox", {
        name: /filter indexers by health status/i,
      }),
      "error"
    );
    expect(onSelectHealth).toHaveBeenCalledWith("error");

    await user.click(screen.getByRole("button", { name: /clear filters/i }));
    expect(onClearFilters).toHaveBeenCalledTimes(1);

    expect(
      screen.getByText(/Testing 2 of 5 indexers · 1 passed · 1 failed/i)
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^cancel$/i }));
    expect(onCancelBatchTest).toHaveBeenCalledTimes(1);
  });
});
