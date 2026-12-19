import { useRef, useState } from "react";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { InlineConfirmAction } from "./inline-confirm-action";

function Harness({ onConfirm }: { onConfirm: () => void }) {
  const [visible, setVisible] = useState(true);
  const fallbackRef = useRef<HTMLInputElement>(null);

  return (
    <div>
      <input ref={fallbackRef} aria-label="Fallback input" />
      {visible && (
        <InlineConfirmAction
          triggerLabel="Clear all"
          confirmLabel="Confirm clear all"
          confirmFallbackRef={fallbackRef}
          onConfirm={() => {
            onConfirm();
            setVisible(false);
          }}
        />
      )}
    </div>
  );
}

describe("InlineConfirmAction", () => {
  it("focuses Cancel on open, restores trigger on cancel, and moves to fallback on confirm", async () => {
    const onConfirm = vi.fn();
    render(<Harness onConfirm={onConfirm} />);

    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Cancel" })
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Clear all" })
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Cancel" })
      );
    });

    fireEvent.click(screen.getByRole("button", { name: "Confirm clear all" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(document.activeElement).toBe(
        screen.getByRole("textbox", { name: "Fallback input" })
      );
    });
  });
});
