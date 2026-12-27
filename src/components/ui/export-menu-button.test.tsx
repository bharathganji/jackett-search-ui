import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ExportMenuButton } from "./export-menu-button";

describe("ExportMenuButton", () => {
  it("opens menu and invokes TXT, CSV, and JSON export handlers", () => {
    const onExportTxt = vi.fn();
    const onExportCsv = vi.fn();
    const onExportJson = vi.fn();

    render(
      <ExportMenuButton
        onExportTxt={onExportTxt}
        onExportCsv={onExportCsv}
        onExportJson={onExportJson}
      />
    );

    const trigger = screen.getByRole("button", { name: "Export" });
    fireEvent.click(trigger);

    fireEvent.click(screen.getByRole("menuitem", { name: "Magnets (.txt)" }));
    expect(onExportTxt).toHaveBeenCalledTimes(1);

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: "CSV (.csv)" }));
    expect(onExportCsv).toHaveBeenCalledTimes(1);

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("menuitem", { name: "JSON (.json)" }));
    expect(onExportJson).toHaveBeenCalledTimes(1);
  });

  it("closes on Escape key", () => {
    render(<ExportMenuButton onExportTxt={vi.fn()} />);
    const trigger = screen.getByRole("button", { name: "Export" });
    fireEvent.click(trigger);
    const menu = screen.getByRole("menu", { name: "Export format" });
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
