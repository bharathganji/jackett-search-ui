import { useEffect, useRef } from "react";

import {
  registerDismissibleLayer,
  unregisterDismissibleLayer,
} from "@/lib/dismissibleLayerStack";

export function useDismissibleLayer(
  active: boolean,
  onDismiss: () => void
): void {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (!active) return;
    const id = registerDismissibleLayer(() => {
      onDismissRef.current();
    });
    return () => {
      unregisterDismissibleLayer(id);
    };
  }, [active]);
}
