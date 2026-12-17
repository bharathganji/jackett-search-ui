import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { clearToasts, toast } from "@/lib/toast";

import { Toaster } from "./toaster";

describe("Toaster & toast store", () => {
  afterEach(() => {
    clearToasts();
    vi.useRealTimers();
  });

  it("renders success, info, and error toasts with appropriate ARIA roles and dismisses manually", async () => {
    const user = userEvent.setup();
    render(<Toaster />);

    act(() => {
      toast.success("Magnet link copied!");
      toast.error("Copy failed");
    });

    expect(screen.getByRole("status")).toHaveTextContent("Magnet link copied!");
    expect(screen.getByRole("alert")).toHaveTextContent("Copy failed");

    const dismissButtons = screen.getAllByRole("button", {
      name: /dismiss notification/i,
    });
    await user.click(dismissButtons[0]!);

    expect(screen.queryByText("Magnet link copied!")).not.toBeInTheDocument();
    expect(screen.getByText("Copy failed")).toBeInTheDocument();
  });

  it("auto-dismisses toasts after their duration expires", () => {
    vi.useFakeTimers();
    render(<Toaster />);

    act(() => {
      toast.info("Temporary notice", 1000);
    });

    expect(screen.getByText("Temporary notice")).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(screen.queryByText("Temporary notice")).not.toBeInTheDocument();
  });
});
