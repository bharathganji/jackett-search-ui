import { createContext } from "react";

import type { CopiedAction } from "./ResultsTableRow";

export interface RowInteractionState {
  activeRowIndex: number | null;
  selectedKeys: Set<string>;
  copiedAction: CopiedAction | null;
  allVisibleSelected: boolean;
  someVisibleSelected: boolean;
}

const EMPTY_SELECTED_KEYS = new Set<string>();

export const RowInteractionContext = createContext<RowInteractionState>({
  activeRowIndex: null,
  selectedKeys: EMPTY_SELECTED_KEYS,
  copiedAction: null,
  allVisibleSelected: false,
  someVisibleSelected: false,
});
