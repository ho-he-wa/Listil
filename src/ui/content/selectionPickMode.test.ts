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

  it("ピック中はリンクの dragstart を抑止する", () => {
    vi.useFakeTimers();
    const link = document.createElement("a");
    link.href = "https://example.com/";
    link.textContent = "hello";
    document.body.appendChild(link);
    startSelectionPickMode({
      onPicked: vi.fn(),
      getSelection: () => null,
    });
    vi.advanceTimersByTime(0);
    const drag = new Event("dragstart", { bubbles: true, cancelable: true });
    link.dispatchEvent(drag);
    expect(drag.defaultPrevented).toBe(true);
    link.remove();
  });

  it("選択取り込み後の click を抑止してリンク遷移を防ぐ", () => {
    vi.useFakeTimers();
    const link = document.createElement("a");
    link.href = "https://example.com/";
    link.textContent = "hello";
    document.body.appendChild(link);
    const onPicked = vi.fn();
    const getSelection = vi.fn(() => ({
      rangeCount: 1,
      anchorNode: link,
      toString: () => "hello",
    })) as unknown as () => Selection | null;
    startSelectionPickMode({ onPicked, getSelection });
    vi.advanceTimersByTime(0);
    link.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, cancelable: true })
    );
    expect(onPicked).toHaveBeenCalledWith("hello");
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    link.remove();
  });

  it("空のリスト外クリックはピックを解除する", () => {
    vi.useFakeTimers();
    const list = document.createElement("ul");
    const outside = document.createElement("p");
    document.body.append(list, outside);
    const onPicked = vi.fn();
    const onCancel = vi.fn();
    startSelectionPickMode({
      onPicked,
      onCancel,
      targetList: list,
      getSelection: () =>
        ({
          rangeCount: 1,
          anchorNode: document.body,
          toString: () => "",
        }) as unknown as Selection,
    });
    vi.advanceTimersByTime(0);
    outside.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onPicked).not.toHaveBeenCalled();
    expect(isSelectionPickModeActive()).toBe(false);
    list.remove();
    outside.remove();
  });

  it("リスト外でもクリック語オプションなら取り込む", () => {
    vi.useFakeTimers();
    const list = document.createElement("ul");
    const outside = document.createElement("p");
    document.body.append(list, outside);
    const onPicked = vi.fn();
    const onCancel = vi.fn();
    startSelectionPickMode({
      onPicked,
      onCancel,
      targetList: list,
      enableClickWord: true,
      expandWordAtPoint: () => "outside-word",
      getSelection: () =>
        ({
          rangeCount: 1,
          anchorNode: document.body,
          toString: () => "",
        }) as unknown as Selection,
    });
    vi.advanceTimersByTime(0);
    outside.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    expect(onPicked).toHaveBeenCalledWith("outside-word");
    expect(onCancel).not.toHaveBeenCalled();
    list.remove();
    outside.remove();
  });
});
