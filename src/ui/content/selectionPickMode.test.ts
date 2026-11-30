import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cancelSelectionPickMode,
  isSelectionPickModeActive,
  startSelectionPickMode,
} from "./selectionPickMode";

describe("startSelectionPickMode", () => {
  afterEach(() => {
    cancelSelectionPickMode();
    document.documentElement.classList.remove("listil-selection-pick-active");
    vi.useRealTimers();
  });

  it("picks non-empty selection after arming on mouseup", () => {
    vi.useFakeTimers();
    const onPicked = vi.fn();
    const onCancel = vi.fn();
    const getSelection = vi.fn(() => ({
      rangeCount: 1,
      anchorNode: document.body,
      toString: () => "  hello  ",
    })) as unknown as () => Selection | null;

    startSelectionPickMode({ onPicked, onCancel, getSelection });
    expect(isSelectionPickModeActive()).toBe(true);
    expect(
      document.documentElement.classList.contains("listil-selection-pick-active")
    ).toBe(true);

    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    expect(onPicked).not.toHaveBeenCalled();

    vi.runAllTimers();
    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    expect(onPicked).toHaveBeenCalledWith("hello");
    expect(isSelectionPickModeActive()).toBe(false);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("stays active when selection is empty and no word at point", () => {
    vi.useFakeTimers();
    const onPicked = vi.fn();
    const getSelection = vi.fn(() => ({
      rangeCount: 1,
      anchorNode: document.body,
      toString: () => "   ",
    })) as unknown as () => Selection | null;

    startSelectionPickMode({
      onPicked,
      getSelection,
      expandWordAtPoint: () => null,
    });
    vi.runAllTimers();
    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    expect(onPicked).not.toHaveBeenCalled();
    expect(isSelectionPickModeActive()).toBe(true);
  });

  it("picks word at point when enableClickWord and selection is empty", () => {
    vi.useFakeTimers();
    const onPicked = vi.fn();
    const getSelection = vi.fn(() => ({
      rangeCount: 1,
      anchorNode: document.body,
      toString: () => "",
    })) as unknown as () => Selection | null;

    startSelectionPickMode({
      onPicked,
      getSelection,
      enableClickWord: true,
      expandWordAtPoint: () => "widget",
    });
    vi.runAllTimers();
    document.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, clientX: 10, clientY: 20 })
    );
    expect(onPicked).toHaveBeenCalledWith("widget");
    expect(isSelectionPickModeActive()).toBe(false);
  });

  it("does not pick word at point when enableClickWord is off", () => {
    vi.useFakeTimers();
    const onPicked = vi.fn();
    const getSelection = vi.fn(() => ({
      rangeCount: 1,
      anchorNode: document.body,
      toString: () => "",
    })) as unknown as () => Selection | null;

    startSelectionPickMode({
      onPicked,
      getSelection,
      enableClickWord: false,
      expandWordAtPoint: () => "widget",
    });
    vi.runAllTimers();
    document.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, clientX: 10, clientY: 20 })
    );
    expect(onPicked).not.toHaveBeenCalled();
    expect(isSelectionPickModeActive()).toBe(true);
  });

  it("ignores selection inside listil chrome", () => {
    vi.useFakeTimers();
    const onPicked = vi.fn();
    const chrome = document.createElement("div");
    chrome.className = "listil-root";
    document.body.appendChild(chrome);
    const getSelection = vi.fn(() => ({
      rangeCount: 1,
      anchorNode: chrome,
      toString: () => "inside",
    })) as unknown as () => Selection | null;

    startSelectionPickMode({ onPicked, getSelection });
    vi.runAllTimers();
    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    expect(onPicked).not.toHaveBeenCalled();
    expect(isSelectionPickModeActive()).toBe(true);
    chrome.remove();
  });

  it("cancels on Escape", () => {
    vi.useFakeTimers();
    const onCancel = vi.fn();
    startSelectionPickMode({
      onPicked: vi.fn(),
      onCancel,
      getSelection: () => null,
    });
    vi.runAllTimers();
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
    );
    expect(onCancel).toHaveBeenCalled();
    expect(isSelectionPickModeActive()).toBe(false);
  });
});
