// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";

import {
  registerDismissibleLayer,
  unregisterDismissibleLayer,
} from "./dismissibleLayerStack";
import { registerModal, unregisterModal } from "./modalStack";
import { hasActiveOverlay } from "./overlayGuards";

describe("hasActiveOverlay", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("returns false when no overlays are registered or mounted", () => {
    expect(hasActiveOverlay()).toBe(false);
  });

  it("returns true when a modal is registered in modalStack", () => {
    const el = document.createElement("div");
    document.body.appendChild(el);
    const id = registerModal(el);
    try {
      expect(hasActiveOverlay()).toBe(true);
    } finally {
      unregisterModal(id);
    }
    expect(hasActiveOverlay()).toBe(false);
  });

  it("returns true when a dismissible layer is registered", () => {
    const id = registerDismissibleLayer(() => {});
    try {
      expect(hasActiveOverlay()).toBe(true);
    } finally {
      unregisterDismissibleLayer(id);
    }
    expect(hasActiveOverlay()).toBe(false);
  });

  it("returns true when a modal portal or popover dialog exists in the DOM", () => {
    const popover = document.createElement("div");
    popover.setAttribute("data-popover-dialog", "");
    document.body.appendChild(popover);
    expect(hasActiveOverlay()).toBe(true);
    popover.remove();
    expect(hasActiveOverlay()).toBe(false);

    const modalPortal = document.createElement("div");
    modalPortal.setAttribute("data-modal-portal", "");
    document.body.appendChild(modalPortal);
    expect(hasActiveOverlay()).toBe(true);
    modalPortal.remove();
    expect(hasActiveOverlay()).toBe(false);
  });
});
