/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  flashListFocus,
  holdListFocus,
  releaseListFocus,
} from "./dockHost";

describe("list focus hold", () => {
  afterEach(() => {
    releaseListFocus();
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it("hold 中は解除まで枠が残る", () => {
    const list = document.createElement("ul");
    document.body.appendChild(list);
    holdListFocus(list);
    expect(list.classList.contains("listil-list-focus")).toBe(true);
    releaseListFocus(list);
    expect(list.classList.contains("listil-list-focus")).toBe(false);
  });

  it("hold 中の flash は無視する", () => {
    vi.useFakeTimers();
    const held = document.createElement("ul");
    const other = document.createElement("ul");
    document.body.append(held, other);
    holdListFocus(held);
    flashListFocus(other);
    expect(held.classList.contains("listil-list-focus")).toBe(true);
    expect(other.classList.contains("listil-list-focus")).toBe(false);
  });

  it("ヒントピック開始で枠が付き、キャンセルで外れる", async () => {
    const { startCriterionHintPick, cancelCriterionHintPick } = await import(
      "./criterionHintPick"
    );
    const list = document.createElement("ul");
    document.body.appendChild(list);
    startCriterionHintPick({
      onPicked: vi.fn(),
      resolveHint: () => null,
      targetList: list,
    });
    expect(list.classList.contains("listil-list-focus")).toBe(true);
    cancelCriterionHintPick();
    expect(list.classList.contains("listil-list-focus")).toBe(false);
  });
});
