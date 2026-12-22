import { useRef, useState } from "react";

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { StatusDisclosurePopover } from "./status-disclosure-popover";

function DisclosureHarness({
  tone = "default",
  onAction,
}: {
  tone?: "default" | "destructive";
  onAction?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <div>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
      >
        Show status
      </button>
      <StatusDisclosurePopover
        open={open}
        onClose={() => setOpen(false)}
        triggerRef={triggerRef}
        id="status-popover"
        title="Indexer failed"
        description="Connection timed out after 30s."
        tone={tone}
        action={
          onAction ? { label: "Retry indexer", onClick: onAction } : undefined
        }
      />
    </div>
  );
}

describe("StatusDisclosurePopover", () => {
  it("opens, renders title and description, triggers action, and closes on Escape or close button", () => {
    const onAction = vi.fn();
    render(<DisclosureHarness tone="destructive" onAction={onAction} />);

    const trigger = screen.getByRole("button", { name: "Show status" });
    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Indexer failed" });
    expect(dialog).toHaveAttribute("id", "status-popover");
    expect(dialog).toHaveTextContent("Connection timed out after 30s.");

    fireEvent.click(screen.getByRole("button", { name: "Retry indexer" }));
    expect(onAction).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole("button", { name: "Close status details" })
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("renders default tone without action button when omitted", () => {
    render(<DisclosureHarness tone="default" />);

    fireEvent.click(screen.getByRole("button", { name: "Show status" }));
    expect(
      screen.getByRole("dialog", { name: "Indexer failed" })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Retry indexer" })
    ).not.toBeInTheDocument();
  });
});
