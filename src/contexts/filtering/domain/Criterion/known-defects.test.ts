/**
 * @vitest-environment jsdom
 */
/**
 * 既知の不具合のテスト。期待値は「正しい挙動」で書いてあり、修正されるまで失敗する。
 * 判定ロジックの修正は別途。修正したら、ここから通常のテストファイルへ移す。
 *
 * 実画面での確認は e2e（npm run test:e2e）側にもある。
 */
import { describe, expect, it } from "vitest";
import { CriterionFactory } from "./CriterionFactory";

const factory = new CriterionFactory();

function card(jobCount: string, wage: string): HTMLElement {
  const host = document.createElement("div");
  host.innerHTML = `
    <li class="card">
      <div class="card-body">
        <div class="field"><span class="field-label">職種</span><span class="field-val">旅館</span></div>
        <div class="field"><span class="field-label">賃金</span><span class="field-val">${wage}</span></div>
        <div class="field"><span class="field-label">求人数</span><span class="field-val">${jobCount}</span></div>
      </div>
    </li>
  `;
  return host.querySelector("li") as HTMLElement;
}

function dlShop(name: string, distance: string): HTMLElement {
  const host = document.createElement("div");
  host.innerHTML = `
    <li>
      <dl>
        <dt>name</dt><dd>${name}</dd>
        <dt>distance</dt><dd>${distance}</dd>
      </dl>
    </li>
  `;
  return host.querySelector("li") as HTMLElement;
}

describe("既知の不具合: 数値比較がラベル以外の数字を拾う", () => {
  // 原因: 項目（カード・dl）全体のテキストを数値比較し、先頭の数字（賃金 1,300）を使う。
  it("カード: 求人数 1名 の項目は、賃金 1,300円 に引かれて *~求人数 >= 3 に当たってはいけない", () => {
    const item = card("1名", "1,300円");
    expect(factory.create("*~求人数 >= 3").findIn(item)).toBeUndefined();
  });

  it("カード: 求人数 5名 の項目は当たり、マーカーは求人数の値の要素に付く（正の対照）", () => {
    const item = card("5名", "1,300円");
    const found = factory.create("*~求人数 >= 3").findIn(item);
    expect(found?.classList.contains("field-val")).toBe(true);
    expect(found?.textContent).toBe("5名");
  });

  // 原因: dl の name（Shop 2）の数字を距離として比較している。
  it("dl: 距離 3.0km の店は、name の Shop 2 に引かれて *~distance <= 2.5km に当たってはいけない", () => {
    const item = dlShop("Shop 2", "3.0km");
    expect(factory.create("*~distance <= 2.5km").findIn(item)).toBeUndefined();
  });

  it("dl: 距離 2.0km の店は当たる（正の対照）", () => {
    const item = dlShop("Shop 2", "2.0km");
    expect(factory.create("*~distance <= 2.5km").findIn(item)).toBeDefined();
  });

  // 原因: dt/dd が平坦に並ぶ構造で、距離の値（dd）と項目名（dt）を対応づけられない（dl 平坦構造は未対応）。
  it("dl: 距離 1.0km の店（Shop 3）は当たる", () => {
    const item = dlShop("Shop 3", "1.0km");
    expect(factory.create("*~distance <= 2.5km").findIn(item)).toBeDefined();
  });
});

describe("既知の不具合（未確定）: 値が項目の直下テキストにある場合は当たらない", () => {
  // 現状は子孫要素だけを見る。直下テキストに値がある li（Cafe D）は当たらない。
  // 当たるべきかは仕様として未確定。当たるのが正しいと仮定して期待値を書く。
  it("<li>Cafe D Distance 1.0km</li> は *~distance <= 2.5km に当たる", () => {
    const host = document.createElement("div");
    host.innerHTML = "<li>Cafe D Distance 1.0km</li>";
    const item = host.querySelector("li") as HTMLElement;
    expect(factory.create("*~distance <= 2.5km").findIn(item)).toBeDefined();
  });
});
