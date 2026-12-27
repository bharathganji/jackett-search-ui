import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { IndexerTagFilterBar } from "./IndexerTagFilterBar";

describe("IndexerTagFilterBar", () => {
  it("renders tag buttons and toggles active tag selection", async () => {
    const user = userEvent.setup();
    const onSelectTag = vi.fn();

    render(
      <IndexerTagFilterBar
        tagCounts={[
          { tag: "fast", count: 3 },
          { tag: "anime", count: 1 },
        ]}
        selectedTag="fast"
        onSelectTag={onSelectTag}
      />
    );

    await user.click(screen.getByRole("button", { name: "fast (3)" }));
    expect(onSelectTag).toHaveBeenCalledWith(null);

    await user.click(screen.getByRole("button", { name: "anime (1)" }));
    expect(onSelectTag).toHaveBeenCalledWith("anime");

    await user.click(screen.getByRole("button", { name: "All Tags" }));
    expect(onSelectTag).toHaveBeenCalledWith(null);
  });

  it("renders nothing when tagCounts is empty", () => {
    const { container } = render(
      <IndexerTagFilterBar
        tagCounts={[]}
        selectedTag={null}
        onSelectTag={vi.fn()}
      />
    );
    expect(container.firstChild).toBeNull();
  });
});
