import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TagChipsInput } from "./TagChipsInput";

describe("TagChipsInput", () => {
  it("renders compact shared Input with inline flex layout and datalist binding", () => {
    render(
      <TagChipsInput
        label="Tags"
        tags={["movies"]}
        availableTags={["movies", "4k", "hdr"]}
        onChange={vi.fn()}
        placeholder="Add tag..."
      />
    );

    const input = screen.getByLabelText("Tags");
    expect(input.className).toContain("h-8");
    expect(input.className).toContain("flex-1");
    expect(input.className).toContain("w-auto");
    expect(input.className).not.toContain("w-full");
    expect(input.className).toContain("placeholder:text-muted-foreground");
    expect(input.className).toContain("placeholder:opacity-100");
    expect(input.className).not.toContain(
      "placeholder:text-muted-foreground/70"
    );
    expect(input.getAttribute("list")).toBeTruthy();
  });
});
