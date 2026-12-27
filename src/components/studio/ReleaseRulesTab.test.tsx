import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MAX_RELEASE_RULE_ENTRIES } from "@/hooks/useReleaseRules";

import { ReleaseRulesTab } from "./ReleaseRulesTab";

function renderTab(
  overrides: Partial<React.ComponentProps<typeof ReleaseRulesTab>> = {}
) {
  const props: React.ComponentProps<typeof ReleaseRulesTab> = {
    blockedGroups: [],
    blockedKeywords: [],
    bypassRules: false,
    onToggleBypassRules: vi.fn(),
    onAddBlockedGroup: vi.fn().mockReturnValue(true),
    onRemoveBlockedGroup: vi.fn(),
    onAddBlockedKeyword: vi.fn().mockReturnValue(true),
    onRemoveBlockedKeyword: vi.fn(),
    ...overrides,
  };
  render(<ReleaseRulesTab {...props} />);
  return props;
}

describe("ReleaseRulesTab", () => {
  it("toggles bypass mode and displays active vs bypassed descriptions", () => {
    const props = renderTab({ bypassRules: false });
    expect(
      screen.getByText(/Global rules automatically hide matching groups/i)
    ).toBeInTheDocument();

    const toggle = screen.getByRole("button", {
      name: /Bypass release rules/i,
    });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(toggle);
    expect(props.onToggleBypassRules).toHaveBeenCalledTimes(1);
  });

  it("renders bypassed banner when bypassRules is true", () => {
    renderTab({ bypassRules: true });
    expect(
      screen.getByText(/Global release rules are temporarily bypassed/i)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Bypass release rules/i })
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("adds and removes blocked groups with whitespace guard and failed-add preservation", () => {
    const onAddBlockedGroup = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    const props = renderTab({
      blockedGroups: ["YIFY"],
      onAddBlockedGroup,
    });

    const input = screen.getByLabelText("Block release group");
    const submitBtn = screen.getAllByRole("button", { name: "Block" })[0]!;
    expect(submitBtn).toBeDisabled();

    // Whitespace-only input does not call handler even on form submit
    fireEvent.change(input, { target: { value: "   " } });
    fireEvent.submit(input.closest("form")!);
    expect(onAddBlockedGroup).not.toHaveBeenCalled();

    // Failed add preserves input
    fireEvent.change(input, { target: { value: "RARBG" } });
    expect(submitBtn).not.toBeDisabled();
    fireEvent.click(submitBtn);
    expect(onAddBlockedGroup).toHaveBeenCalledWith("RARBG");
    expect(input).toHaveValue("RARBG");

    // Successful add clears input
    fireEvent.click(submitBtn);
    expect(input).toHaveValue("");

    // Removing existing chip calls handler
    fireEvent.click(
      screen.getByRole("button", { name: "Unblock release group YIFY" })
    );
    expect(props.onRemoveBlockedGroup).toHaveBeenCalledWith("YIFY");
  });

  it("adds and removes blocked keywords and guards empty submissions", () => {
    const onAddBlockedKeyword = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    const props = renderTab({
      blockedKeywords: ["HDCAM"],
      onAddBlockedKeyword,
    });

    const input = screen.getByLabelText("Block keyword");
    const submitBtn = screen.getAllByRole("button", { name: "Block" })[1]!;

    fireEvent.change(input, { target: { value: "  " } });
    fireEvent.submit(input.closest("form")!);
    expect(onAddBlockedKeyword).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "KORSUB" } });
    fireEvent.click(submitBtn);
    expect(onAddBlockedKeyword).toHaveBeenCalledWith("KORSUB");
    expect(input).toHaveValue("KORSUB");

    fireEvent.click(submitBtn);
    expect(input).toHaveValue("");

    fireEvent.click(
      screen.getByRole("button", { name: "Unblock keyword HDCAM" })
    );
    expect(props.onRemoveBlockedKeyword).toHaveBeenCalledWith("HDCAM");
  });

  it("disables Block buttons when max entries are reached", () => {
    const maxed = Array.from(
      { length: MAX_RELEASE_RULE_ENTRIES },
      (_, i) => `item-${i}`
    );
    renderTab({ blockedGroups: maxed, blockedKeywords: maxed });

    fireEvent.change(screen.getByLabelText("Block release group"), {
      target: { value: "EXTRA" },
    });
    fireEvent.change(screen.getByLabelText("Block keyword"), {
      target: { value: "EXTRA" },
    });

    const [groupBtn, keywordBtn] = screen.getAllByRole("button", {
      name: "Block",
    });
    expect(groupBtn).toBeDisabled();
    expect(keywordBtn).toBeDisabled();
  });
});
