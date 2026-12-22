import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import axe from "axe-core";
import { describe, expect, it, vi } from "vitest";

import { IncognitoBanner } from "./IncognitoBanner";

describe("IncognitoBanner", () => {
  it("renders status copy and invokes onExit when Exit Incognito is clicked", async () => {
    const onExit = vi.fn();
    const user = userEvent.setup();

    const { container } = render(<IncognitoBanner onExit={onExit} />);

    const region = screen.getByRole("region", {
      name: /incognito mode active/i,
    });
    expect(region).toBeInTheDocument();
    expect(screen.getByText(/incognito mode active/i)).toBeInTheDocument();
    expect(
      screen.getByText(/recent searches, url history, and search cache/i)
    ).toBeInTheDocument();

    const exitBtn = screen.getByRole("button", { name: /exit incognito/i });
    await user.click(exitBtn);
    expect(onExit).toHaveBeenCalledTimes(1);

    const axeResults = await axe.run(container);
    expect(axeResults.violations).toHaveLength(0);
  });
});
