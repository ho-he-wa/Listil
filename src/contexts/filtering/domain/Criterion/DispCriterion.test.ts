/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { CriterionFactory } from "./CriterionFactory";

describe("DispCriterion の現行挙動（特性テスト）", () => {
  const factory = new CriterionFactory();

  it("ヒントと値が同じ要素にあれば、その要素を返す", () => {
    const root = document.createElement("div");
    root.innerHTML = `<div>事業所名：商事</div>`;
    const c = factory.create("*~事業所名 *= 商事");
    expect(c.findIn(root)?.textContent).toBe("事業所名：商事");
  });

  it("子孫のうちヒントを含み値に合う最小の要素（行）を返す", () => {
    const root = document.createElement("div");
    root.innerHTML = `<div class="field"><span class="l">職種</span><span class="v">旅館</span></div>`;
    const c = factory.create("*~職種 *= 旅館");
    expect(c.findIn(root)).toBe(root.querySelector(".field"));
  });

  it("ラベルと値が別の欄にある場合は当たらない（現行）", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <div class="field"><span>職種</span><span>-</span></div>
      <div class="field"><span>承認</span><span>旅館</span></div>
    `;
    const c = factory.create("*~職種 = 旅館");
    expect(c.findIn(root)).toBeUndefined();
  });

  it("ヒントを含んでも値に合わなければ undefined", () => {
    const root = document.createElement("div");
    root.innerHTML = `<div>価格 120円</div>`;
    const c = factory.create("*~価格 <= 100円");
    expect(c.findIn(root)).toBeUndefined();
  });

  it("display:none の要素自身は候補から外れるが、親のテキストには含まれて当たる（現行）", () => {
    const root = document.createElement("div");
    root.innerHTML = `<div><span style="display:none">価格 80円</span></div>`;
    const c = factory.create("*~価格 <= 100円");
    expect(c.findIn(root)).toBe(root.querySelector("div"));
  });

  it("ヒントは大文字小文字を区別しない", () => {
    const root = document.createElement("div");
    root.innerHTML = `<div>Price 80</div>`;
    const c = factory.create("*~price *= 80");
    expect(c.findIn(root)?.textContent).toBe("Price 80");
  });
});
