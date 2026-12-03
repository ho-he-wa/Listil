/**
 * @vitest-environment jsdom
 */
/**
 * 特殊条件（*@ / *~）の構文と照合の退行テスト。
 * 既知の不具合（数値の誤マッチ等）は known-defects.test.ts に分けてある。
 */
import { describe, expect, it } from "vitest";
import { CriterionFactory } from "./CriterionFactory";

const factory = new CriterionFactory();

function el(html: string): HTMLElement {
  const host = document.createElement("div");
  host.innerHTML = html;
  return host.firstElementChild as HTMLElement;
}

describe("構文の受理と拒否", () => {
  it("*d: *a: *i: *s: *( の旧接頭辞は構文として受理されない", () => {
    for (const legacy of [
      "*d:Price<=100",
      "*a:data-x=1",
      "*i:x",
      "*s:x",
      "*(a)",
    ]) {
      expect(factory.tryCreate(legacy), legacy).toBeNull();
    }
  });

  it("*@ で抽出指定がない（セレクタだけ）は受理されない", () => {
    expect(factory.tryCreate("*@[data-price]")).toBeNull();
  });

  it("*@[attr] の糖衣構文は受理される", () => {
    expect(factory.tryCreate("*@[data-price] <= 100")).not.toBeNull();
  });

  it("*~ は、ヒントと演算子と値があれば受理される", () => {
    expect(factory.tryCreate("*~求人数 >= 3")).not.toBeNull();
  });
});

describe("*@ の照合", () => {
  it("糖衣構文 [attr] の値で比較する（要素自身も対象）", () => {
    const target = el('<li data-kind="food">apple</li>');
    expect(factory.create("*@[data-kind] = food").findIn(target)).toBe(target);
    expect(
      factory.create("*@[data-kind] = drink").findIn(target)
    ).toBeUndefined();
  });

  it("子孫の要素も対象になり、一致した子孫を返す", () => {
    const item = el(
      '<li><span class="a">x</span><span class="tag" data-kind="food">y</span></li>'
    );
    const found = factory.create("*@.tag attr(data-kind) = food").findIn(item);
    expect(found?.classList.contains("tag")).toBe(true);
  });

  it("in 演算子は一覧のいずれかに一致すれば当たる", () => {
    const food = el('<li data-kind="food">apple</li>');
    const drink = el('<li data-kind="drink">tea</li>');
    const other = el('<li data-kind="tool">saw</li>');
    const c = factory.create("*@[data-kind] in (food, drink)");
    expect(c.findIn(food)).toBeDefined();
    expect(c.findIn(drink)).toBeDefined();
    expect(c.findIn(other)).toBeUndefined();
  });

  it("不正な CSS セレクタは例外にせず、一致なしとして扱う", () => {
    const item = el('<li data-kind="food">apple</li>');
    // パーサーは通るが CSS として不正なセレクタ
    const c = factory.create("*@li:::bad attr(data-kind) = food");
    expect(() => c.findIn(item)).not.toThrow();
    expect(c.findIn(item)).toBeUndefined();
  });

  it("value 抽出は、input 以外でも value 属性を読む", () => {
    const div = el('<div value="x">d</div>');
    expect(factory.create("*@div value = x").findIn(div)).toBe(div);
    const other = el('<div value="y">d</div>');
    expect(factory.create("*@div value = x").findIn(other)).toBeUndefined();
  });
});

describe("*~ の照合（既知の不具合を除く）", () => {
  it("ヒントを含むラベルと値の対で、値が一致すればその値の要素を返す（テーブル外）", () => {
    const item = el(`
      <li>
        <div class="pair"><span class="key">職種</span><span class="val">旅館</span></div>
        <div class="pair"><span class="key">職種2</span><span class="val">飲食</span></div>
      </li>
    `);
    const found = factory.create("*~職種 *= 旅館").findIn(item);
    expect(found?.classList.contains("val")).toBe(true);
    expect(found?.textContent).toBe("旅館");
  });

  it("ヒントに一致しない値だけの項目は当たらない", () => {
    const item = el(`
      <li>
        <div class="pair"><span class="key">職種</span><span class="val">旅館</span></div>
      </li>
    `);
    expect(factory.create("*~職種 *= 飲食").findIn(item)).toBeUndefined();
  });

  it("テーブル行では、ヒントの列（th の位置）と同じ位置の td を返す", () => {
    const table = el(`
      <table>
        <thead><tr><th>職種</th><th>賃金</th></tr></thead>
        <tbody><tr><td>旅館</td><td>1,300円</td></tr></tbody>
      </table>
    `);
    const tr = table.querySelector("tbody tr") as HTMLElement;
    const cell = tr.querySelectorAll("td")[0];
    expect(factory.create("*~職種 *= 旅館").findIn(tr)).toBe(cell);
    expect(factory.create("*~職種 *= 飲食").findIn(tr)).toBeUndefined();
  });
});
