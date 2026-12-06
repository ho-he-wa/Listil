/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  cellRanges,
  clearHintPreview,
  HINT_PREVIEW_HIGHLIGHT,
  HINT_PREVIEW_LABEL_HIGHLIGHT,
  partitionHintPreviewElements,
  showHintPreview,
  showHintPreviewParts,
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

  it("showHintPreviewParts はラベル色と値色を分けて登録する", () => {
    document.body.innerHTML =
      "<table><tr><th>価格</th></tr><tr><td>80円</td></tr></table>";
    const th = document.querySelector("th")!;
    const td = document.querySelector("td")!;
    const label = document.createRange();
    label.selectNodeContents(th);
    const value = document.createRange();
    value.selectNodeContents(td);
    showHintPreviewParts([label], [value]);
    expect(registry.get(HINT_PREVIEW_LABEL_HIGHLIGHT)?.ranges).toEqual([label]);
    expect(registry.get(HINT_PREVIEW_HIGHLIGHT)?.ranges).toEqual([value]);
    clearHintPreview();
    expect(registry.has(HINT_PREVIEW_LABEL_HIGHLIGHT)).toBe(false);
    expect(registry.has(HINT_PREVIEW_HIGHLIGHT)).toBe(false);
  });

  it("showHintPreview はラベル色をクリアする", () => {
    document.body.innerHTML =
      "<table><tr><th>価格</th></tr><tr><td>80円</td></tr></table>";
    const th = document.querySelector("th")!;
    const td = document.querySelector("td")!;
    const label = document.createRange();
    label.selectNodeContents(th);
    const value = document.createRange();
    value.selectNodeContents(td);
    showHintPreviewParts([label], [value]);
    showHintPreview([value]);
    expect(registry.has(HINT_PREVIEW_LABEL_HIGHLIGHT)).toBe(false);
    expect(registry.get(HINT_PREVIEW_HIGHLIGHT)?.ranges).toEqual([value]);
  });

  it("cellRanges は各セルの中身を範囲にする", () => {
    document.body.innerHTML = "<table><tr><th>価格</th></tr><tr><td>80円</td></tr></table>";
    const cells = Array.from(document.querySelectorAll<HTMLElement>("th, td"));
    const ranges = cellRanges(cells);
    expect(ranges.map((r) => r.toString())).toEqual(["価格", "80円"]);
  });

  it("partitionHintPreviewElements はカード欄と dl をラベル／値に分ける", () => {
    document.body.innerHTML = `
      <div class="field"><span class="field-label">求人数</span><span class="field-val">1名</span></div>
      <dl><dt>distance</dt><dd>2.0km</dd></dl>
      <span>Distance 1.0km</span>
    `;
    const field = document.querySelector<HTMLElement>(".field")!;
    const dt = document.querySelector<HTMLElement>("dt")!;
    const dd = document.querySelector<HTMLElement>("dd")!;
    const span = document.querySelector<HTMLElement>("span:not([class])")!;
    const parts = partitionHintPreviewElements([field, dt, dd, span]);
    expect(parts.labels).toEqual([
      field.querySelector<HTMLElement>(".field-label"),
      dt,
    ]);
    expect(parts.values).toEqual([
      field.querySelector<HTMLElement>(".field-val"),
      dd,
      span,
    ]);
  });

  it("CSS.highlights が無い環境では何もせず例外も出さない", () => {
    Reflect.deleteProperty(globalThis, "CSS");
    Reflect.deleteProperty(globalThis, "Highlight");
    expect(() => showHintPreview([])).not.toThrow();
    expect(() => clearHintPreview()).not.toThrow();
  });
});
