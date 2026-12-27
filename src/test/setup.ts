import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, vi } from "vitest";

import { clearToasts, setToastAutoDismissDisabled } from "@/lib/toast";

if (typeof HTMLCanvasElement !== "undefined") {
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    configurable: true,
    writable: true,
    value: () => null,
  });
}

const rafShim = (cb: FrameRequestCallback): number =>
  window.setTimeout(() => cb(Date.now()), 16);
const cancelRafShim = (id: number): void => {
  window.clearTimeout(id);
};

function installRafShim(): void {
  if (typeof window === "undefined") return;
  Object.defineProperty(window, "requestAnimationFrame", {
    configurable: true,
    writable: true,
    value: rafShim,
  });
  Object.defineProperty(window, "cancelAnimationFrame", {
    configurable: true,
    writable: true,
    value: cancelRafShim,
  });
}

installRafShim();

afterEach(() => {
  cleanup();
  clearToasts();
  setToastAutoDismissDisabled(false);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  installRafShim();
  try {
    window.localStorage.clear();
  } catch {
    // Ignore restricted storage environments
  }
  try {
    window.sessionStorage.clear();
  } catch {
    // Ignore restricted storage environments
  }
  if (typeof window !== "undefined") {
    try {
      window.history.replaceState(null, "", "/");
    } catch {
      // Ignore restricted history environments
    }
  }
});

afterAll(() => {
  vi.resetModules();
});
