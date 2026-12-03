/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  cellRanges,
  clearHintPreview,
  HINT_PREVIEW_HIGHLIGHT,
  showHintPreview,
} from "./criterionHintPreview";

type FakeHighlight = { ranges: Range[] };

// jsdom には CSS.highlights / Highlight が無いので、テストごとに差し込んで外す
let registry: Map<string, FakeHighlight>;

beforeEach(() => {
  registry = new Map();
  class FakeHighlightImpl {
    ranges: Range[];
    constructor(...ranges: Range[]) {
      this.ranges = ranges;
    }
  }
  Reflect.set(globalThis, "CSS", { highlights: registry });
  Reflect.set(globalThis, "Highlight", FakeHighlightImpl);
});

afterEach(() => {
  Reflect.deleteProperty(globalThis, "CSS");
  Reflect.deleteProperty(globalThis, "Highlight");
  document.body.innerHTML = "";
});

describe("criterionHintPreview", () => {
  it("showHintPreview は指定範囲を所定の名前で登録する", () => {
    document.body.innerHTML = "<span>価格</span><span>80円</span>";
    const [a, b] = Array.from(document.querySelectorAll("span"));
    const r1 = document.createRange();
    r1.selectNodeContents(a);
    const r2 = document.createRange();
    r2.selectNodeContents(b);
    showHintPreview([r1, r2]);
    const entry = registry.get(HINT_PREVIEW_HIGHLIGHT);
    expect(entry?.ranges).toEqual([r1, r2]);
  });

  it("空配列を渡すと登録を外す", () => {
    document.body.innerHTML = "<span>価格</span>";
    const r = document.createRange();
    r.selectNodeContents(document.querySelector("span")!);
    showHintPreview([r]);
    showHintPreview([]);
    expect(registry.has(HINT_PREVIEW_HIGHLIGHT)).toBe(false);
  });

  it("clearHintPreview は登録を外す", () => {
    document.body.innerHTML = "<span>価格</span>";
    const r = document.createRange();
    r.selectNodeContents(document.querySelector("span")!);
    showHintPreview([r]);
    clearHintPreview();
    expect(registry.has(HINT_PREVIEW_HIGHLIGHT)).toBe(false);
  });

  it("cellRanges は各セルの中身を範囲にする", () => {
    document.body.innerHTML = "<table><tr><th>価格</th></tr><tr><td>80円</td></tr></table>";
    const cells = Array.from(document.querySelectorAll<HTMLElement>("th, td"));
    const ranges = cellRanges(cells);
    expect(ranges.map((r) => r.toString())).toEqual(["価格", "80円"]);
  });

  it("CSS.highlights が無い環境では何もせず例外も出さない", () => {
    Reflect.deleteProperty(globalThis, "CSS");
    Reflect.deleteProperty(globalThis, "Highlight");
    expect(() => showHintPreview([])).not.toThrow();
    expect(() => clearHintPreview()).not.toThrow();
  });
});
