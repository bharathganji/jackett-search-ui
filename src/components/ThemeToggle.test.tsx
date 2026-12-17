import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ThemeToggle } from "./ThemeToggle";

const setThemeMock = vi.fn();
let mockResolvedTheme = "light";

vi.mock("next-themes", () => ({
  useTheme: () => ({
    theme: mockResolvedTheme,
    resolvedTheme: mockResolvedTheme,
    setTheme: setThemeMock,
  }),
}));

describe("ThemeToggle", () => {
  it("exposes aria-pressed reflecting dark mode state and toggles theme", async () => {
    const user = userEvent.setup();
    mockResolvedTheme = "light";
    setThemeMock.mockClear();

    const { rerender } = render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: /toggle dark theme/i });
    expect(button).toHaveAttribute("aria-pressed", "false");

    await user.click(button);
    expect(setThemeMock).toHaveBeenCalledWith("dark");

    mockResolvedTheme = "dark";
    rerender(<ThemeToggle />);
    expect(
      screen.getByRole("button", { name: /toggle dark theme/i })
    ).toHaveAttribute("aria-pressed", "true");
  });
});
