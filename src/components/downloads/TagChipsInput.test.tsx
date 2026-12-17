import { useState } from "react";

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { TagChipsInput } from "./TagChipsInput";

function Harness({ onChangeSpy }: { onChangeSpy: (tags: string[]) => void }) {
  const [tags, setTags] = useState(["4k", "hdr"]);
  return (
    <TagChipsInput
      label="Tags"
      tags={tags}
      availableTags={["4k", "hdr", "anime"]}
      onChange={(next) => {
        onChangeSpy(next);
        setTags(next);
      }}
    />
  );
}

describe("TagChipsInput", () => {
  it("adds tags, uses 24px remove targets, and restores focus to remaining chip or input on removal", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<Harness onChangeSpy={onChange} />);

    const remove4k = screen.getByRole("button", { name: /Remove tags 4k/i });
    expect(remove4k).toHaveClass("target-min-hit", "min-h-6", "min-w-6");

    await user.click(remove4k);
    expect(onChange).toHaveBeenCalledWith(["hdr"]);

    const removeHdr = screen.getByRole("button", { name: /Remove tags hdr/i });
    await waitFor(() => {
      expect(document.activeElement).toBe(removeHdr);
    });

    await user.click(removeHdr);
    expect(onChange).toHaveBeenCalledWith([]);

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByLabelText(/^Tags$/i));
    });
  });
});
