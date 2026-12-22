import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SavedSearchFilterChips } from "./SavedSearchFilterChips";

describe("SavedSearchFilterChips", () => {
  it("toggles collection and tag filters", () => {
    const onSelectCollection = vi.fn();
    const onSelectTag = vi.fn();

    render(
      <SavedSearchFilterChips
        collections={["Movies", "TV"]}
        allTags={["4k", "hdr"]}
        selectedCollection="Movies"
        selectedTag={null}
        onSelectCollection={onSelectCollection}
        onSelectTag={onSelectTag}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Movies" }));
    expect(onSelectCollection).toHaveBeenCalledWith(null);

    fireEvent.click(screen.getByRole("button", { name: "TV" }));
    expect(onSelectCollection).toHaveBeenCalledWith("TV");

    fireEvent.click(screen.getByRole("button", { name: "#4k" }));
    expect(onSelectTag).toHaveBeenCalledWith("4k");
  });
});
