import { getDismissibleLayerCount } from "@/lib/dismissibleLayerStack";
import { getModalCount } from "@/lib/modalStack";

/**
 * Returns true when any modal dialog, popover dialog, or dismissible layer
 * is currently active so global keyboard shortcuts can yield to it.
 */
export function hasActiveOverlay(): boolean {
  if (getModalCount() > 0 || getDismissibleLayerCount() > 0) {
    return true;
  }
  if (typeof document !== "undefined") {
    return (
      document.querySelector("[data-modal-portal], [data-popover-dialog]") !==
      null
    );
  }
  return false;
}
