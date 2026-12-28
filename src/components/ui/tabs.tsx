import {
  type KeyboardEvent,
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useId,
  useMemo,
  useRef,
} from "react";

import { cn } from "@/lib/utils";

interface TabsContextValue {
  value: string;
  onValueChange: (next: string) => void;
  baseId: string;
  sharedPanelId: string | undefined;
  registerTab: (tabValue: string, el: HTMLButtonElement | null) => void;
  getTabOrder: () => string[];
  focusTab: (tabValue: string) => void;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(componentName: string): TabsContextValue {
  const ctx = useContext(TabsContext);
  if (!ctx) {
    throw new Error(`${componentName} must be rendered inside <Tabs>`);
  }
  return ctx;
}

export interface TabsProps<T extends string = string> {
  value: T;
  onValueChange: (value: T) => void;
  idPrefix?: string | undefined;
  /**
   * When true, all tabs control a single shared TabsPanel (e.g. a filtered list).
   * When false (default), each tab controls its own panel and inactive tabs omit
   * dangling aria-controls when their panel is unmounted.
   */
  sharedPanel?: boolean | undefined;
  className?: string | undefined;
  children: ReactNode;
}

export function Tabs<T extends string = string>({
  value,
  onValueChange,
  idPrefix,
  sharedPanel = false,
  className,
  children,
}: TabsProps<T>) {
  const generatedId = useId();
  const baseId = idPrefix ?? generatedId;
  const sharedPanelId = sharedPanel ? `${baseId}-panel` : undefined;

  const tabNodesRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const tabListRef = useRef<HTMLDivElement | null>(null);

  const registerTab = useCallback(
    (tabValue: string, el: HTMLButtonElement | null) => {
      if (el) {
        tabNodesRef.current.set(tabValue, el);
      } else {
        tabNodesRef.current.delete(tabValue);
      }
    },
    []
  );

  const getTabOrder = useCallback((): string[] => {
    const entries = Array.from(tabNodesRef.current.entries()).filter(
      ([, el]) => el.isConnected && !el.disabled
    );
    entries.sort(([, a], [, b]) => {
      if (a === b) return 0;
      const pos = a.compareDocumentPosition(b);
      if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
      if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
      return 0;
    });
    return entries.map(([val]) => val);
  }, []);

  const focusTab = useCallback((tabValue: string) => {
    const el = tabNodesRef.current.get(tabValue);
    el?.focus();
  }, []);

  const handleValueChange = useCallback(
    (next: string) => {
      onValueChange(next as T);
    },
    [onValueChange]
  );

  const ctx = useMemo<TabsContextValue>(
    () => ({
      value,
      onValueChange: handleValueChange,
      baseId,
      sharedPanelId,
      registerTab,
      getTabOrder,
      focusTab,
    }),
    [
      baseId,
      focusTab,
      getTabOrder,
      handleValueChange,
      registerTab,
      sharedPanelId,
      value,
    ]
  );

  // Keep ref referenced for potential future extensions without lint warnings
  void tabListRef;

  return (
    <TabsContext.Provider value={ctx}>
      {className ? <div className={className}>{children}</div> : children}
    </TabsContext.Provider>
  );
}

export interface TabsListProps {
  ariaLabel?: string | undefined;
  "aria-label"?: string | undefined;
  className?: string | undefined;
  children: ReactNode;
}

export function TabsList({
  ariaLabel,
  "aria-label": ariaLabelProp,
  className,
  children,
}: TabsListProps) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel ?? ariaLabelProp}
      className={className}
    >
      {children}
    </div>
  );
}

export interface TabsTriggerProps {
  value: string;
  className?: string | undefined;
  disabled?: boolean | undefined;
  onMouseEnter?: (() => void) | undefined;
  onFocus?: (() => void) | undefined;
  children: ReactNode;
}

export function TabsTrigger({
  value,
  className,
  disabled = false,
  onMouseEnter,
  onFocus,
  children,
}: TabsTriggerProps) {
  const ctx = useTabsContext("TabsTrigger");
  const isSelected = ctx.value === value;
  const tabId = `${ctx.baseId}-tab-${value}`;
  const panelId = ctx.sharedPanelId ?? `${ctx.baseId}-panel-${value}`;

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const order = ctx.getTabOrder();
    if (order.length === 0) return;
    const currentIndex = order.indexOf(value);
    if (currentIndex === -1) return;

    let nextIndex: number | null = null;
    if (e.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % order.length;
    } else if (e.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + order.length) % order.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = order.length - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      e.stopPropagation();
      const nextValue = order[nextIndex];
      if (nextValue !== undefined) {
        ctx.onValueChange(nextValue);
        ctx.focusTab(nextValue);
      }
    }
  };

  return (
    <button
      ref={(el) => ctx.registerTab(value, el)}
      id={tabId}
      type="button"
      role="tab"
      aria-selected={isSelected}
      aria-controls={ctx.sharedPanelId || isSelected ? panelId : undefined}
      tabIndex={isSelected ? 0 : -1}
      disabled={disabled}
      onClick={() => ctx.onValueChange(value)}
      onMouseEnter={onMouseEnter}
      onFocus={onFocus}
      onKeyDown={handleKeyDown}
      className={cn(
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        className
      )}
    >
      {children}
    </button>
  );
}

export interface TabsPanelProps {
  /**
   * Required when using per-tab panels. Omit when <Tabs sharedPanel> is true.
   */
  value?: string | undefined;
  tabIndex?: number | undefined;
  className?: string | undefined;
  children: ReactNode;
}

export function TabsPanel(props: TabsPanelProps) {
  const { value, className, children } = props;
  const resolvedTabIndex = "tabIndex" in props ? props.tabIndex : 0;
  const ctx = useTabsContext("TabsPanel");
  const isShared = Boolean(ctx.sharedPanelId);

  if (!isShared && value !== undefined && ctx.value !== value) {
    return null;
  }

  const activeValue = isShared ? ctx.value : (value ?? ctx.value);
  const panelId = ctx.sharedPanelId ?? `${ctx.baseId}-panel-${activeValue}`;
  const labelledBy = `${ctx.baseId}-tab-${activeValue}`;

  return (
    <div
      id={panelId}
      role="tabpanel"
      tabIndex={resolvedTabIndex}
      aria-labelledby={labelledBy}
      className={cn(
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-transparent focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
    >
      {children}
    </div>
  );
}
