/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cancelCriterionHintPick,
  startCriterionHintPick,
} from "./criterionHintPick";
import {
  cancelCriterionSelectorPick,
  startCriterionSelectorPick,
} from "./criterionSelectorPick";
import { isListilPickSessionActive } from "./listilPickSessionActive";
import {
  cancelSelectionPickMode,
  startSelectionPickMode,
} from "./selectionPickMode";

describe("isListilPickSessionActive", () => {
  afterEach(() => {
    cancelSelectionPickMode();
    cancelCriterionHintPick();
    cancelCriterionSelectorPick();
    vi.useRealTimers();
  });

  it("いずれのピックも無いときは false", () => {
    expect(isListilPickSessionActive()).toBe(false);
  });

  it("文字列選択ピック中は true", () => {
    vi.useFakeTimers();
    startSelectionPickMode({ onPicked: vi.fn(), getSelection: () => null });
    expect(isListilPickSessionActive()).toBe(true);
  });

  it("ヒントピック中は true", () => {
    startCriterionHintPick({ onPicked: vi.fn(), resolveHint: () => null });
    expect(isListilPickSessionActive()).toBe(true);
  });

  it("Selectorピック中は true", () => {
    const list = document.createElement("ul");
    document.body.appendChild(list);
    startCriterionSelectorPick({ onPicked: vi.fn(), targetList: list });
    expect(isListilPickSessionActive()).toBe(true);
    list.remove();
  });
});
