// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import { getFocusableElements, isElementHidden } from "./focusableElements";

describe("focusableElements", () => {
  it("excludes hidden, inert, aria-hidden, and negative tabindex elements", () => {
    const container = document.createElement("div");
    container.innerHTML = `
      <button id="ok">OK</button>
      <button id="hidden" hidden>Hidden</button>
      <div aria-hidden="true"><button id="aria">Aria</button></div>
      <div style="display: none"><button id="none">None</button></div>
      <button id="neg" tabindex="-1">Neg</button>
    `;
    document.body.appendChild(container);
    try {
      const result = getFocusableElements(container);
      expect(result.map((el) => el.id)).toEqual(["ok"]);
      expect(isElementHidden(container.querySelector("#hidden")!)).toBe(true);
    } finally {
      container.remove();
    }
  });

  it("collapses named radio groups to the checked radio or first radio", () => {
    const container = document.createElement("div");
    container.innerHTML = `
      <form>
        <input type="radio" name="g1" id="r1" />
        <input type="radio" name="g1" id="r2" checked />
        <input type="radio" name="g2" id="r3" />
        <input type="radio" name="g2" id="r4" />
      </form>
    `;
    document.body.appendChild(container);
    try {
      const result = getFocusableElements(container);
      expect(result.map((el) => el.id)).toEqual(["r2", "r3"]);
    } finally {
      container.remove();
    }
  });
});
