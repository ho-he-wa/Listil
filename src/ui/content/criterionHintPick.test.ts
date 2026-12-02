import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildHintCriterion,
  canStartHintPick,
  cancelCriterionHintPick,
  startCriterionHintPick,
} from "./criterionHintPick";
import { parsePatternInput } from "./parsePatternInput";

describe("canStartHintPick", () => {
  it("is false for empty or blank keyword", () => {
    expect(canStartHintPick("")).toBe(false);
    expect(canStartHintPick("   ")).toBe(false);
  });

  it("is false when the field already holds a *-criterion", () => {
    expect(canStartHintPick("*~Distance = 2.0km")).toBe(false);
  });

  it("is true for a keyword", () => {
    expect(canStartHintPick("2.0km")).toBe(true);
    expect(canStartHintPick("  2.0km ")).toBe(true);
  });
});

describe("buildHintCriterion", () => {
  it("builds *~<hint> = <keyword>", () => {
    expect(buildHintCriterion("Distance", "2.0km")).toBe(
      "*~Distance = 2.0km"
    );
  });

  it("trims the keyword", () => {
    expect(buildHintCriterion("Distance", "  2.0km  ")).toBe(
      "*~Distance = 2.0km"
    );
  });

  it("leaves the value empty when keyword is empty", () => {
    expect(buildHintCriterion("Distance", "")).toBe("*~Distance =");
  });

  it("ignores an existing *-criterion as keyword", () => {
    expect(buildHintCriterion("Distance", "*~Price <= 3")).toBe(
      "*~Distance ="
    );
  });

  it("produces a criterion the parser accepts when a keyword is given", () => {
    const built = buildHintCriterion("Distance", "2.0km");
    expect(parsePatternInput(built).ok).toBe(true);
  });
});

describe("startCriterionHintPick", () => {
  afterEach(() => {
    cancelCriterionHintPick();
    document.documentElement.classList.remove(
      "listil-criterion-hint-pick-active"
    );
    vi.useRealTimers();
  });

  it("picks the word at the clicked point after arming", () => {
    vi.useFakeTimers();
    const onPicked = vi.fn();
    startCriterionHintPick({
      onPicked,
      expandWordAtPoint: () => "Distance",
    });
    expect(
      document.documentElement.classList.contains(
        "listil-criterion-hint-pick-active"
      )
    ).toBe(true);

    // 起動クリックの mouseup では拾わない
    document.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, clientX: 1, clientY: 1 })
    );
    expect(onPicked).not.toHaveBeenCalled();

    vi.runAllTimers();
    document.body.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, clientX: 1, clientY: 1 })
    );
    expect(onPicked).toHaveBeenCalledWith("Distance");
    expect(
      document.documentElement.classList.contains(
        "listil-criterion-hint-pick-active"
      )
    ).toBe(false);
  });

  it("stays active when no word is at the point", () => {
    vi.useFakeTimers();
    const onPicked = vi.fn();
    startCriterionHintPick({
      onPicked,
      expandWordAtPoint: () => null,
    });
    vi.runAllTimers();
    document.body.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, clientX: 1, clientY: 1 })
    );
    expect(onPicked).not.toHaveBeenCalled();
    expect(
      document.documentElement.classList.contains(
        "listil-criterion-hint-pick-active"
      )
    ).toBe(true);
  });

  it("ignores clicks on listil chrome", () => {
    vi.useFakeTimers();
    const onPicked = vi.fn();
    const chrome = document.createElement("div");
    chrome.className = "listil-root";
    document.body.appendChild(chrome);
    startCriterionHintPick({
      onPicked,
      expandWordAtPoint: () => "Distance",
    });
    vi.runAllTimers();
    chrome.dispatchEvent(
      new MouseEvent("mouseup", { bubbles: true, clientX: 1, clientY: 1 })
    );
    expect(onPicked).not.toHaveBeenCalled();
    chrome.remove();
  });

  it("cancels on Escape and calls onCancel", () => {
    vi.useFakeTimers();
    const onPicked = vi.fn();
    const onCancel = vi.fn();
    startCriterionHintPick({
      onPicked,
      onCancel,
      expandWordAtPoint: () => "Distance",
    });
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
    );
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onPicked).not.toHaveBeenCalled();
  });
});
