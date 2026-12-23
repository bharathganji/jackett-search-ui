import { createElement, useContext } from "react";

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RowInteractionContext } from "./rowInteractionContext";

function ContextProbe() {
  const ctx = useContext(RowInteractionContext);
  return createElement(
    "div",
    { "data-testid": "probe" },
    `${String(ctx.activeRowIndex)}:${ctx.selectedKeys.size}:${String(ctx.allVisibleSelected)}:${String(ctx.someVisibleSelected)}`
  );
}

describe("RowInteractionContext", () => {
  it("provides empty default interaction state when no provider is mounted", () => {
    render(createElement(ContextProbe));
    expect(screen.getByTestId("probe")).toHaveTextContent("null:0:false:false");
  });
});
