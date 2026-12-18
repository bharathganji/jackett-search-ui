export type MenuNavKey = "ArrowDown" | "ArrowUp" | "Home" | "End";

export function getNextMenuIndex(
  currentIndex: number,
  key: MenuNavKey,
  itemCount: number
): number {
  if (itemCount <= 0) return -1;

  switch (key) {
    case "ArrowDown":
      return (currentIndex + 1 + itemCount) % itemCount;
    case "ArrowUp":
      return (currentIndex - 1 + itemCount) % itemCount;
    case "Home":
      return 0;
    case "End":
      return itemCount - 1;
  }
}

export function getNextSuggestionsGridPosition(
  activeRow: number,
  activeCol: 0 | 1 | 2,
  key: "ArrowDown" | "ArrowUp" | "ArrowRight" | "ArrowLeft",
  rowCount: number,
  getMaxCol: (row: number) => 1 | 2
): { row: number; col: 0 | 1 | 2 } | null {
  if (rowCount <= 0) return null;
  if (key === "ArrowDown" || key === "ArrowUp") {
    const nextRow =
      key === "ArrowDown"
        ? (activeRow + 1) % rowCount
        : (activeRow - 1 + rowCount) % rowCount;
    const maxCol = getMaxCol(nextRow);
    return {
      row: nextRow,
      col: activeCol > maxCol ? maxCol : activeCol,
    };
  }
  if (activeRow < 0) return null;
  const maxCol = getMaxCol(activeRow);
  const nextCol =
    key === "ArrowRight"
      ? (Math.min(maxCol, activeCol + 1) as 0 | 1 | 2)
      : (Math.max(0, activeCol - 1) as 0 | 1 | 2);
  return { row: activeRow, col: nextCol };
}

export function clampSuggestionsGridPosition(
  activeRow: number,
  activeCol: 0 | 1 | 2,
  rowCount: number,
  getMaxCol: (row: number) => 1 | 2
): { row: number; col: 0 | 1 | 2 } {
  const row = activeRow >= rowCount ? rowCount - 1 : activeRow;
  if (row < 0) return { row: -1, col: 0 };
  const maxCol = getMaxCol(row);
  return { row, col: activeCol > maxCol ? maxCol : activeCol };
}

export type SuggestionsKeyOutcome =
  | { type: "open"; row: number; col: 0 }
  | { type: "move"; row: number; col: 0 | 1 | 2 }
  | { type: "close" }
  | { type: "activate"; row: number; col: 0 | 1 | 2 }
  | null;

export function resolveSuggestionsKeyDown(params: {
  key: string;
  dropdownOpen: boolean;
  gridVisible: boolean;
  activeRow: number;
  activeCol: 0 | 1 | 2;
  rowCount: number;
  getMaxCol: (row: number) => 1 | 2;
}): SuggestionsKeyOutcome {
  const {
    key,
    dropdownOpen,
    gridVisible,
    activeRow,
    activeCol,
    rowCount,
    getMaxCol,
  } = params;
  if (key === "ArrowDown" || key === "ArrowUp") {
    if (!dropdownOpen) {
      return {
        type: "open",
        row: rowCount > 0 ? (key === "ArrowDown" ? 0 : rowCount - 1) : -1,
        col: 0,
      };
    }
    const next = getNextSuggestionsGridPosition(
      activeRow,
      activeCol,
      key,
      rowCount,
      getMaxCol
    );
    return next ? { type: "move", ...next } : null;
  }
  if ((key === "ArrowRight" || key === "ArrowLeft") && gridVisible) {
    const next = getNextSuggestionsGridPosition(
      activeRow,
      activeCol,
      key,
      rowCount,
      getMaxCol
    );
    return next && next.col !== activeCol ? { type: "move", ...next } : null;
  }
  if (key === "Escape" && dropdownOpen) return { type: "close" };
  if (
    (key === "Enter" || (key === " " && activeCol > 0)) &&
    gridVisible &&
    activeRow >= 0
  ) {
    return { type: "activate", row: activeRow, col: activeCol };
  }
  return null;
}
