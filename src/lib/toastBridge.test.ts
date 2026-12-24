import { describe, expect, it, vi } from "vitest";

import {
  getToastsSnapshot,
  notifyToastCreated,
  setToastsSnapshot,
  subscribeToastCreated,
  subscribeToasts,
} from "./toastBridge";

describe("toastBridge", () => {
  it("notifies snapshot subscribers and created-toast subscribers", () => {
    const onChange = vi.fn();
    const onCreated = vi.fn();
    const unsubChange = subscribeToasts(onChange);
    const unsubCreated = subscribeToastCreated(onCreated);

    const item = {
      id: 1,
      type: "info" as const,
      message: "Hello",
      durationMs: 3000,
    };

    setToastsSnapshot([item]);
    expect(getToastsSnapshot()).toEqual([item]);
    expect(onChange).toHaveBeenCalledTimes(1);

    notifyToastCreated(item);
    expect(onCreated).toHaveBeenCalledWith(item);

    unsubChange();
    unsubCreated();
    setToastsSnapshot([]);
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
