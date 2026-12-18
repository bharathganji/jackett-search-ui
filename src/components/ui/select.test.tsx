import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Select } from "./select";

describe("Select", () => {
  it("renders default size with semantic @layer components classes", () => {
    render(
      <Select aria-label="Target client">
        <option value="qb">qBittorrent</option>
      </Select>
    );
    const select = screen.getByLabelText("Target client");
    expect(select.className).toContain("ui-select");
    expect(select.className).toContain("ui-select-size-default");
  });

  it("renders sm and pill size variants", () => {
    render(
      <>
        <Select size="sm" aria-label="Queue sort">
          <option value="added">Added</option>
        </Select>
        <Select size="pill" aria-label="Filter by year">
          <option value="">All Years</option>
        </Select>
      </>
    );
    expect(screen.getByLabelText("Queue sort").className).toContain(
      "ui-select-size-sm"
    );
    expect(screen.getByLabelText("Filter by year").className).toContain(
      "ui-select-size-pill"
    );
  });

  it("merges custom className overrides", () => {
    render(
      <Select size="pill" className="shrink-0" aria-label="Custom select">
        <option value="a">A</option>
      </Select>
    );
    const select = screen.getByLabelText("Custom select");
    expect(select.className).toContain("ui-select");
    expect(select.className).toContain("shrink-0");
  });
});
