import { createElement, useContext } from "react";

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  ActiveRowIndexContext,
  RowInteractionContext,
} from "./rowInteractionContext";

function ContextProbe() {
  const ctx = useContext(RowInteractionContext);
  const activeRowIndex = useContext(ActiveRowIndexContext);
  return createElement(
    "div",
    { "data-testid": "probe" },
    `${String(activeRowIndex)}:${ctx.selectedKeys.size}:${String(ctx.allVisibleSelected)}:${String(ctx.someVisibleSelected)}`
  );
}

describe("RowInteractionContext", () => {
  it("provides empty default interaction state and null active row when no provider is mounted", () => {
    render(createElement(ContextProbe));
    expect(screen.getByTestId("probe")).toHaveTextContent("null:0:false:false");
  });
});
