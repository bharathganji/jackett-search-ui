import { useState } from "react";

import { fireEvent, render, screen } from "@testing-library/react";
import axe from "axe-core";
import { describe, expect, it } from "vitest";

import { Tabs, TabsList, TabsPanel, TabsTrigger } from "./tabs";

function PerTabHarness() {
  const [tab, setTab] = useState<"one" | "two" | "three">("one");
  return (
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList ariaLabel="Example sections">
        <TabsTrigger value="one">One</TabsTrigger>
        <TabsTrigger value="two">Two</TabsTrigger>
        <TabsTrigger value="three">Three</TabsTrigger>
      </TabsList>
      <TabsPanel value="one">Panel One</TabsPanel>
      <TabsPanel value="two">Panel Two</TabsPanel>
      <TabsPanel value="three">Panel Three</TabsPanel>
    </Tabs>
  );
}

function SharedPanelHarness() {
  const [tab, setTab] = useState<"all" | "active">("all");
  return (
    <Tabs value={tab} onValueChange={setTab} sharedPanel>
      <TabsList ariaLabel="Queue filters">
        <TabsTrigger value="all">All</TabsTrigger>
        <TabsTrigger value="active">Active</TabsTrigger>
      </TabsList>
      <div role="status">Intermediary banner</div>
      <TabsPanel>Showing: {tab}</TabsPanel>
    </Tabs>
  );
}

describe("Tabs", () => {
  it("implements roving tabIndex, ArrowRight/ArrowLeft/Home/End wrap-around, and ARIA linking", () => {
    render(<PerTabHarness />);

    const tabOne = screen.getByRole("tab", { name: "One" });
    const tabTwo = screen.getByRole("tab", { name: "Two" });
    const tabThree = screen.getByRole("tab", { name: "Three" });

    expect(tabOne).toHaveAttribute("aria-selected", "true");
    expect(tabOne).toHaveAttribute("tabindex", "0");
    expect(tabTwo).toHaveAttribute("tabindex", "-1");
    expect(tabTwo).not.toHaveAttribute("aria-controls");

    const panel = screen.getByRole("tabpanel", { name: "One" });
    expect(tabOne).toHaveAttribute("aria-controls", panel.id);
    expect(panel).toHaveAttribute("aria-labelledby", tabOne.id);

    tabOne.focus();
    fireEvent.keyDown(tabOne, { key: "ArrowRight" });
    expect(document.activeElement).toBe(tabTwo);
    expect(tabTwo).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel", { name: "Two" })).toHaveTextContent(
      "Panel Two"
    );

    fireEvent.keyDown(tabTwo, { key: "End" });
    expect(document.activeElement).toBe(tabThree);
    expect(tabThree).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(tabThree, { key: "ArrowRight" });
    expect(document.activeElement).toBe(tabOne);
    expect(tabOne).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(tabOne, { key: "ArrowLeft" });
    expect(document.activeElement).toBe(tabThree);
    expect(tabThree).toHaveAttribute("aria-selected", "true");

    fireEvent.keyDown(tabThree, { key: "Home" });
    expect(document.activeElement).toBe(tabOne);
    expect(tabOne).toHaveAttribute("aria-selected", "true");
  });

  it("supports a single shared TabsPanel with intermediary elements", () => {
    render(<SharedPanelHarness />);

    const tabAll = screen.getByRole("tab", { name: "All" });
    const tabActive = screen.getByRole("tab", { name: "Active" });
    const panel = screen.getByRole("tabpanel", { name: "All" });

    expect(tabAll).toHaveAttribute("aria-controls", panel.id);
    expect(tabActive).toHaveAttribute("aria-controls", panel.id);
    expect(panel).toHaveTextContent("Showing: all");

    fireEvent.keyDown(tabAll, { key: "ArrowRight" });
    expect(document.activeElement).toBe(tabActive);
    expect(screen.getByRole("tabpanel", { name: "Active" })).toHaveTextContent(
      "Showing: active"
    );
  });

  it("makes TabsPanel keyboard-focusable by default with focus-visible ring and supports tabIndex override", () => {
    render(
      <Tabs value="one" onValueChange={() => {}}>
        <TabsList ariaLabel="Focusable panels">
          <TabsTrigger value="one">One</TabsTrigger>
          <TabsTrigger value="two">Two</TabsTrigger>
        </TabsList>
        <TabsPanel value="one">Default focusable panel</TabsPanel>
      </Tabs>
    );

    const defaultPanel = screen.getByRole("tabpanel", { name: "One" });
    expect(defaultPanel).toHaveAttribute("tabindex", "0");
    expect(defaultPanel.className).toContain("focus-visible:ring-2");
    expect(defaultPanel.className).toContain(
      "focus-visible:outline-transparent"
    );

    render(
      <Tabs value="custom" onValueChange={() => {}}>
        <TabsList ariaLabel="Opt-out panels">
          <TabsTrigger value="custom">Custom</TabsTrigger>
        </TabsList>
        <TabsPanel value="custom" tabIndex={undefined}>
          Opt-out panel
        </TabsPanel>
      </Tabs>
    );

    const optOutPanel = screen.getByRole("tabpanel", { name: "Custom" });
    expect(optOutPanel).not.toHaveAttribute("tabindex");
  });

  it("passes axe-core checks with zero violations", async () => {
    const { container } = render(<PerTabHarness />);
    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });
});
