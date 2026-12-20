import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getDismissibleLayerCount,
  isTopmostDismissibleLayer,
  registerDismissibleLayer,
  unregisterDismissibleLayer,
} from "./dismissibleLayerStack";

describe("dismissibleLayerStack", () => {
  const layerIds: symbol[] = [];

  afterEach(() => {
    while (layerIds.length > 0) {
      const id = layerIds.pop();
      if (id) unregisterDismissibleLayer(id);
    }
    expect(getDismissibleLayerCount()).toBe(0);
  });

  it("dismisses only the topmost layer on Escape in LIFO order", () => {
    const outer = vi.fn();
    const inner = vi.fn();

    const outerId = registerDismissibleLayer(outer);
    layerIds.push(outerId);
    const innerId = registerDismissibleLayer(inner);
    layerIds.push(innerId);

    expect(getDismissibleLayerCount()).toBe(2);
    expect(isTopmostDismissibleLayer(innerId)).toBe(true);
    expect(isTopmostDismissibleLayer(outerId)).toBe(false);

    const firstEscape = new KeyboardEvent("keydown", {
      key: "Escape",
      cancelable: true,
    });
    document.dispatchEvent(firstEscape);

    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
    expect(firstEscape.defaultPrevented).toBe(true);

    unregisterDismissibleLayer(innerId);
    expect(getDismissibleLayerCount()).toBe(1);
    expect(isTopmostDismissibleLayer(outerId)).toBe(true);

    const secondEscape = new KeyboardEvent("keydown", {
      key: "Escape",
      cancelable: true,
    });
    document.dispatchEvent(secondEscape);

    expect(outer).toHaveBeenCalledTimes(1);
    expect(secondEscape.defaultPrevented).toBe(true);
  });

  it("ignores non-Escape keys and already-defaultPrevented Escape events", () => {
    const dismiss = vi.fn();
    layerIds.push(registerDismissibleLayer(dismiss));

    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(dismiss).not.toHaveBeenCalled();

    const prevented = new KeyboardEvent("keydown", {
      key: "Escape",
      cancelable: true,
    });
    prevented.preventDefault();
    document.dispatchEvent(prevented);
    expect(dismiss).not.toHaveBeenCalled();
  });

  it("handles out-of-order and duplicate unregistration safely", () => {
    const first = vi.fn();
    const second = vi.fn();
    const third = vi.fn();

    const id1 = registerDismissibleLayer(first);
    const id2 = registerDismissibleLayer(second);
    const id3 = registerDismissibleLayer(third);
    layerIds.push(id1, id2, id3);

    unregisterDismissibleLayer(id2);
    unregisterDismissibleLayer(id2); // idempotent
    expect(getDismissibleLayerCount()).toBe(2);

    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", cancelable: true })
    );
    expect(third).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
    expect(first).not.toHaveBeenCalled();

    unregisterDismissibleLayer(id3);
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", cancelable: true })
    );
    expect(first).toHaveBeenCalledTimes(1);
  });
});
