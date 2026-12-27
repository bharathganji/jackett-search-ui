import { createRef } from "react";

import { act, fireEvent, renderHook } from "@testing-library/react";
import type { TableVirtuosoHandle } from "react-virtuoso";
import { describe, expect, it, vi } from "vitest";

import type { JackettSearchResult } from "@/types/search";

import { useResultsKeyboardNav } from "./useResultsKeyboardNav";

const items: JackettSearchResult[] = [
  {
    Title: "Item One",
    IndexerId: "idx1",
    Size: 1000,
    Seeders: 10,
    Leechers: 2,
    Year: 2024,
    InfoHash: "1111",
    Link: "",
    MagnetUri: "magnet:?xt=urn:btih:1111",
    Details: "https://example.com/1",
  },
  {
    Title: "Item Two",
    IndexerId: "idx2",
    Size: 2000,
    Seeders: 20,
    Leechers: 4,
    Year: 2024,
    InfoHash: "2222",
    Link: "",
    MagnetUri: "magnet:?xt=urn:btih:2222",
    Details: "https://example.com/2",
  },
];

describe("useResultsKeyboardNav", () => {
  it("navigates active rows and triggers row actions via keyboard shortcuts", () => {
    const onRowCopy = vi.fn();
    const onOpenShortcuts = vi.fn();
    const onInspectResult = vi.fn();
    const onToggleSave = vi.fn();
    const onSendToClient = vi.fn();
    const announcePolite = vi.fn();
    const restoreFocus = vi.fn();
    const filterInputRef = createRef<HTMLInputElement>();
    const shortcutsBtnRef = createRef<HTMLButtonElement>();
    const tableVirtuosoRef = createRef<TableVirtuosoHandle>();

    const { result } = renderHook(() =>
      useResultsKeyboardNav({
        resultsCount: items.length,
        sortedResults: items,
        rowKeys: ["k1", "k2"],
        searchQuery: "test",
        isMobile: false,
        singleKeyShortcutsEnabled: true,
        isOverlayOpen: false,
        filterInputRef,
        shortcutsBtnRef,
        tableVirtuosoRef,
        announcePolite,
        restoreFocus,
        onRowCopy,
        onOpenShortcuts,
        onInspectResult,
        onToggleSave,
        onSendToClient,
      })
    );

    expect(result.current.activeRowIndex).toBeNull();

    // Move down with j
    act(() => {
      fireEvent.keyDown(document, { key: "j" });
    });
    expect(result.current.activeRowIndex).toBe(0);

    // Move to end with End
    act(() => {
      fireEvent.keyDown(document, { key: "End" });
    });
    expect(result.current.activeRowIndex).toBe(1);

    // Copy magnet with c
    act(() => {
      fireEvent.keyDown(document, { key: "c" });
    });
    expect(onRowCopy).toHaveBeenCalledWith(
      "magnet",
      "magnet:?xt=urn:btih:2222",
      "k2"
    );

    // Inspect details with d
    act(() => {
      fireEvent.keyDown(document, { key: "d" });
    });
    expect(onInspectResult).toHaveBeenCalledWith(items[1], expect.anything());

    // Toggle save with s
    act(() => {
      fireEvent.keyDown(document, { key: "s" });
    });
    expect(onToggleSave).toHaveBeenCalledWith(items[1]);

    // Send active row to download client with q
    act(() => {
      fireEvent.keyDown(document, { key: "q" });
    });
    expect(onSendToClient).toHaveBeenCalledWith(items[1]);

    // Open shortcuts with ?
    act(() => {
      fireEvent.keyDown(document, { key: "?", shiftKey: true });
    });
    expect(onOpenShortcuts).toHaveBeenCalled();

    // Clear active row with Escape
    act(() => {
      fireEvent.keyDown(document, { key: "Escape" });
    });
    expect(result.current.activeRowIndex).toBeNull();
  });

  it("ignores single-key shortcuts when disabled or overlay is open", () => {
    const onOpenShortcuts = vi.fn();
    const { result } = renderHook(() =>
      useResultsKeyboardNav({
        resultsCount: items.length,
        sortedResults: items,
        rowKeys: ["k1", "k2"],
        searchQuery: "test",
        isMobile: false,
        singleKeyShortcutsEnabled: false,
        isOverlayOpen: false,
        filterInputRef: createRef<HTMLInputElement>(),
        shortcutsBtnRef: createRef<HTMLButtonElement>(),
        tableVirtuosoRef: createRef<TableVirtuosoHandle>(),
        announcePolite: vi.fn(),
        restoreFocus: vi.fn(),
        onRowCopy: vi.fn(),
        onOpenShortcuts,
        onInspectResult: vi.fn(),
      })
    );

    act(() => {
      fireEvent.keyDown(document, { key: "j" });
      fireEvent.keyDown(document, { key: "?", shiftKey: true });
    });
    expect(result.current.activeRowIndex).toBeNull();
    expect(onOpenShortcuts).not.toHaveBeenCalled();

    // ArrowDown still works when single-key shortcuts are disabled
    act(() => {
      fireEvent.keyDown(document, { key: "ArrowDown" });
    });
    expect(result.current.activeRowIndex).toBe(0);
  });

  it("keeps the document keydown listener attached without re-registering across consecutive j and k steps", () => {
    const addListenerSpy = vi.spyOn(document, "addEventListener");
    const filterInputRef = createRef<HTMLInputElement>();
    const shortcutsBtnRef = createRef<HTMLButtonElement>();
    const tableVirtuosoRef = createRef<TableVirtuosoHandle>();
    const announcePolite = vi.fn();
    const restoreFocus = vi.fn();
    const onRowCopy = vi.fn();
    const onOpenShortcuts = vi.fn();
    const onInspectResult = vi.fn();
    const rowKeys = ["k1", "k2"];

    const { result } = renderHook(() =>
      useResultsKeyboardNav({
        resultsCount: items.length,
        sortedResults: items,
        rowKeys,
        searchQuery: "test",
        isMobile: false,
        singleKeyShortcutsEnabled: true,
        isOverlayOpen: false,
        filterInputRef,
        shortcutsBtnRef,
        tableVirtuosoRef,
        announcePolite,
        restoreFocus,
        onRowCopy,
        onOpenShortcuts,
        onInspectResult,
      })
    );

    const keydownRegistrationsBefore = addListenerSpy.mock.calls.filter(
      ([eventName]) => eventName === "keydown"
    ).length;
    expect(keydownRegistrationsBefore).toBe(1);

    act(() => {
      fireEvent.keyDown(document, { key: "j" });
    });
    expect(result.current.activeRowIndex).toBe(0);

    act(() => {
      fireEvent.keyDown(document, { key: "j" });
    });
    expect(result.current.activeRowIndex).toBe(1);

    act(() => {
      fireEvent.keyDown(document, { key: "k" });
    });
    expect(result.current.activeRowIndex).toBe(0);

    const keydownRegistrationsAfter = addListenerSpy.mock.calls.filter(
      ([eventName]) => eventName === "keydown"
    ).length;
    expect(keydownRegistrationsAfter).toBe(1);

    addListenerSpy.mockRestore();
  });

  it("scopes Arrow/Home/End/Escape row nav to tableContainerRef and yields to active overlays or defaultPrevented events", () => {
    const container = document.createElement("div");
    const rowEl = document.createElement("div");
    container.appendChild(rowEl);
    document.body.appendChild(container);
    const tableContainerRef = { current: container };
    const onOpenShortcuts = vi.fn();

    const { result } = renderHook(() =>
      useResultsKeyboardNav({
        resultsCount: items.length,
        sortedResults: items,
        rowKeys: ["k1", "k2"],
        searchQuery: "test",
        isMobile: false,
        singleKeyShortcutsEnabled: true,
        filterInputRef: createRef<HTMLInputElement>(),
        shortcutsBtnRef: createRef<HTMLButtonElement>(),
        tableVirtuosoRef: createRef<TableVirtuosoHandle>(),
        tableContainerRef,
        announcePolite: vi.fn(),
        restoreFocus: vi.fn(),
        onRowCopy: vi.fn(),
        onOpenShortcuts,
        onInspectResult: vi.fn(),
      })
    );

    // ArrowDown outside the results table container must NOT hijack navigation
    act(() => {
      fireEvent.keyDown(document, { key: "ArrowDown" });
      fireEvent.keyDown(document, { key: "Home" });
    });
    expect(result.current.activeRowIndex).toBeNull();

    // ArrowDown inside the results table container navigates rows
    act(() => {
      fireEvent.keyDown(rowEl, { key: "ArrowDown" });
    });
    expect(result.current.activeRowIndex).toBe(0);

    // Active popover dialog suppresses both global and container shortcuts
    const popover = document.createElement("div");
    popover.setAttribute("data-popover-dialog", "");
    document.body.appendChild(popover);
    act(() => {
      fireEvent.keyDown(rowEl, { key: "ArrowDown" });
      fireEvent.keyDown(document, { key: "?", shiftKey: true });
    });
    expect(result.current.activeRowIndex).toBe(0);
    expect(onOpenShortcuts).not.toHaveBeenCalled();
    popover.remove();

    // Pre-prevented keydown events are ignored
    const preventedEvent = new KeyboardEvent("keydown", {
      key: "ArrowDown",
      bubbles: true,
      cancelable: true,
    });
    preventedEvent.preventDefault();
    act(() => {
      rowEl.dispatchEvent(preventedEvent);
    });
    expect(result.current.activeRowIndex).toBe(0);

    container.remove();
  });
});
