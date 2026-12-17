import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ErrorDisplay } from "./ErrorDisplay";

describe("ErrorDisplay", () => {
  it("invokes onRetry with zero arguments so click MouseEvent is never forwarded", () => {
    const onRetry = vi.fn();
    render(<ErrorDisplay error="Network failure" onRetry={onRetry} />);

    expect(screen.getByText("Network failure")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /retry/i }));

    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onRetry.mock.calls[0]).toEqual([]);
  });
});
