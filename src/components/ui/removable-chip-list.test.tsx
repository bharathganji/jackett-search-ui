import { useRef, useState } from "react";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RemovableChipList } from "./removable-chip-list";

function Harness({ initial }: { initial: string[] }) {
  const [items, setItems] = useState(initial);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div>
      <input ref={inputRef} aria-label="Add item" />
      <RemovableChipList
        items={items}
        onRemove={(item) => setItems((prev) => prev.filter((x) => x !== item))}
        fallbackRef={inputRef}
        emptyText="No items"
        getRemoveAriaLabel={(item) => `Remove ${item}`}
      />
    </div>
  );
}

describe("RemovableChipList", () => {
  it("moves focus to the next remaining remove button and falls back to the input when emptied", async () => {
    render(<Harness initial={["NTb", "FLUX"]} />);

    const firstBtn = screen.getByRole("button", { name: "Remove NTb" });
    expect(firstBtn.className).toContain("target-min-hit");
    expect(firstBtn.className).toContain("min-h-6");
    expect(firstBtn.className).toContain("min-w-6");
    firstBtn.focus();
    fireEvent.click(firstBtn);

    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Remove FLUX" })
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "Remove FLUX" }));

    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("textbox", { name: "Add item" })
      );
    });
    expect(screen.getByText("No items")).toBeInTheDocument();
  });

  it("hides remove buttons when readOnly is true", () => {
    render(
      <RemovableChipList
        items={["NTb"]}
        onRemove={() => {}}
        readOnly
        getRemoveAriaLabel={(item) => `Remove ${item}`}
      />
    );

    expect(screen.getByText("NTb")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
