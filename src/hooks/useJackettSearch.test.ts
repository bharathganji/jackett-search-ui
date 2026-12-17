import { describe, expect, it } from "vitest";

import { shouldFocusSearchOnKeyDown } from "./useJackettSearch";

function makeKeyEvent(
  init: KeyboardEventInit & { target?: EventTarget | null }
): KeyboardEvent {
  const { target, ...eventInit } = init;
  const event = new KeyboardEvent("keydown", eventInit);
  if (target !== undefined) {
    Object.defineProperty(event, "target", { value: target });
  }
  return event;
}

describe("shouldFocusSearchOnKeyDown", () => {
  it("matches Ctrl+K, Cmd+K, and uppercase K (Caps Lock)", () => {
    expect(
      shouldFocusSearchOnKeyDown(makeKeyEvent({ key: "k", ctrlKey: true }))
    ).toBe(true);
    expect(
      shouldFocusSearchOnKeyDown(makeKeyEvent({ key: "k", metaKey: true }))
    ).toBe(true);
    expect(
      shouldFocusSearchOnKeyDown(makeKeyEvent({ key: "K", ctrlKey: true }))
    ).toBe(true);
  });

  it("rejects bare '/' and extra Alt or Shift modifiers", () => {
    expect(shouldFocusSearchOnKeyDown(makeKeyEvent({ key: "/" }))).toBe(false);
    expect(shouldFocusSearchOnKeyDown(makeKeyEvent({ key: "k" }))).toBe(false);
    expect(
      shouldFocusSearchOnKeyDown(
        makeKeyEvent({ key: "k", ctrlKey: true, altKey: true })
      )
    ).toBe(false);
    expect(
      shouldFocusSearchOnKeyDown(
        makeKeyEvent({ key: "k", ctrlKey: true, shiftKey: true })
      )
    ).toBe(false);
  });

  it("ignores composing events and editable targets (input, textarea, select, contentEditable)", () => {
    expect(
      shouldFocusSearchOnKeyDown(
        makeKeyEvent({ key: "k", ctrlKey: true, isComposing: true })
      )
    ).toBe(false);

    const input = document.createElement("input");
    const textarea = document.createElement("textarea");
    const select = document.createElement("select");
    const editableDiv = document.createElement("div");
    Object.defineProperty(editableDiv, "isContentEditable", { value: true });

    expect(
      shouldFocusSearchOnKeyDown(
        makeKeyEvent({ key: "k", ctrlKey: true, target: input })
      )
    ).toBe(false);
    expect(
      shouldFocusSearchOnKeyDown(
        makeKeyEvent({ key: "k", ctrlKey: true, target: textarea })
      )
    ).toBe(false);
    expect(
      shouldFocusSearchOnKeyDown(
        makeKeyEvent({ key: "k", ctrlKey: true, target: select })
      )
    ).toBe(false);
    expect(
      shouldFocusSearchOnKeyDown(
        makeKeyEvent({ key: "k", ctrlKey: true, target: editableDiv })
      )
    ).toBe(false);

    // Non-HTMLElement targets like document or window do not throw
    expect(
      shouldFocusSearchOnKeyDown(
        makeKeyEvent({ key: "k", ctrlKey: true, target: document })
      )
    ).toBe(true);
  });
});
