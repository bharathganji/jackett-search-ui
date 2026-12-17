import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ThemeToggle } from "./ThemeToggle";

const setThemeMock = vi.fn();
let mockTheme = "light";
let mockResolvedTheme = "light";

vi.mock("next-themes", () => ({
  useTheme: () => ({
    theme: mockTheme,
    resolvedTheme: mockResolvedTheme,
    setTheme: setThemeMock,
  }),
}));

describe("ThemeToggle", () => {
  it("exposes aria-pressed reflecting dark mode state and toggles theme", async () => {
    const user = userEvent.setup();
    mockTheme = "light";
    mockResolvedTheme = "light";
    setThemeMock.mockClear();

    const { rerender } = render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: /toggle dark theme/i });
    expect(button).toHaveAttribute("aria-pressed", "false");

    await user.click(button);
    expect(setThemeMock).toHaveBeenCalledWith("dark");

    mockTheme = "dark";
    mockResolvedTheme = "dark";
    rerender(<ThemeToggle />);
    expect(
      screen.getByRole("button", { name: /toggle dark theme/i })
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("toggles cleanly on first click when theme is 'system'", async () => {
    const user = userEvent.setup();
    mockTheme = "system";
    mockResolvedTheme = "light";
    setThemeMock.mockClear();

    const { rerender } = render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: /toggle dark theme/i });
    expect(button).toHaveAttribute("aria-pressed", "false");

    await user.click(button);
    expect(setThemeMock).toHaveBeenLastCalledWith("dark");

    mockTheme = "system";
    mockResolvedTheme = "dark";
    rerender(<ThemeToggle />);
    expect(button).toHaveAttribute("aria-pressed", "true");

    await user.click(button);
    expect(setThemeMock).toHaveBeenLastCalledWith("light");
  });
});
