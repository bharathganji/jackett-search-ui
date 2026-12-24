import { createContext } from "react";

import type { CopiedAction } from "./ResultsTableRow";

export interface RowInteractionState {
  selectedKeys: Set<string>;
  copiedAction: CopiedAction | null;
  allVisibleSelected: boolean;
  someVisibleSelected: boolean;
}

const EMPTY_SELECTED_KEYS = new Set<string>();

export const RowInteractionContext = createContext<RowInteractionState>({
  selectedKeys: EMPTY_SELECTED_KEYS,
  copiedAction: null,
  allVisibleSelected: false,
  someVisibleSelected: false,
});

export const ActiveRowIndexContext = createContext<number | null>(null);
