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
