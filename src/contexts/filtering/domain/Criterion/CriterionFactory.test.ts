/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { CriterionFactory } from "./CriterionFactory";
import { DispCriterion } from "./DispCriterion";
import { QueryCriterion } from "./QueryCriterion";

describe("CriterionFactory", () => {
  const factory = new CriterionFactory();

  it("creates QueryCriterion for *@ with text extract", () => {
    expect(
      factory.create("*@span.price text <= 100")
    ).toBeInstanceOf(QueryCriterion);
  });

  it("creates QueryCriterion for attribute omit sugar", () => {
    const c = factory.create("*@[data-price] <= 100");
    expect(c).toBeInstanceOf(QueryCriterion);
    expect((c as QueryCriterion).extract).toEqual({
      kind: "attr",
      name: "data-price",
    });
  });

  it("creates DispCriterion for *~", () => {
    expect(factory.create("*~価格 <= 100円")).toBeInstanceOf(DispCriterion);
  });

  it("throws for old *a:/*i:/*s:/*d: prefixes", () => {
    expect(() => factory.create("*a:data-price <= 100")).toThrow();
    expect(() => factory.create("*i:product-price <= 100")).toThrow();
    expect(() => factory.create("*s:span.price=>text <= 100")).toThrow();
    expect(() => factory.create("*d:価格 <= 100円")).toThrow();
  });


  it("throws for unsupported prefix", () => {
    expect(() => factory.create("plain")).toThrow();
  });

  it("throws for grouped expressions", () => {
    expect(() =>
      factory.create("*(@span text <= 1)")
    ).toThrow(/not supported yet/);
  });
});

describe("QueryCriterion", () => {
  const factory = new CriterionFactory();

  it("findIn matches attribute values", () => {
    const root = document.createElement("div");
    root.innerHTML = `<span data-price="80">a</span><span data-price="120">b</span>`;
    const c = factory.create("*@[data-price] <= 100");
    const found = c.findIn(root);
    expect(found?.getAttribute("data-price")).toBe("80");
  });

  it("findIn は指定属性以外の値ではマッチしない", () => {
    const root = document.createElement("div");
    root.innerHTML = `<span data-price="120" data-rank="50">x</span>`;
    const c = factory.create("*@[data-price] <= 100");
    expect(c.findIn(root)).toBeUndefined();
  });

  it("findIn はルート要素自身の属性も対象にする", () => {
    const root = document.createElement("li");
    root.setAttribute("data-price", "80");
    root.textContent = "item";
    const c = factory.create("*@[data-price] <= 100");
    expect(c.findIn(root)).toBe(root);
  });

  it("findIn matches form control value", () => {
    const root = document.createElement("div");
    root.innerHTML = `<input name="product-price" value="80" /><input name="product-price" value="150" />`;
    const c = factory.create(
      '*@[name="product-price"] value <= 100'
    );
    const found = c.findIn(root);
    expect(found).toBeInstanceOf(HTMLInputElement);
    expect((found as HTMLInputElement).value).toBe("80");
  });

  it("findIn matches selector text against numeric criterion", () => {
    const root = document.createElement("div");
    root.innerHTML = `<div><span class="price">80</span></div>`;
    const c = factory.create("*@span.price text <= 100");
    expect(c.findIn(root)?.textContent).toBe("80");
  });

  it("findIn matches text contains with *=", () => {
    const root = document.createElement("div");
    root.innerHTML = `<span class="label">送料込・税込</span>`;
    const c = factory.create("*@span.label text *= 送料込");
    expect(c.findIn(root)?.textContent).toContain("送料込");
  });

  it("findIn matches attr() extract on complex selector", () => {
    const root = document.createElement("div");
    root.innerHTML = `<li data-price="80"><span>x</span></li>`;
    const c = factory.create("*@li attr(data-price) <= 100");
    expect(c.findIn(root)?.tagName).toBe("LI");
  });

  it("findIn matches in-list of text values", () => {
    const root = document.createElement("div");
    root.innerHTML = `<span class="category">日用品</span>`;
    const c = factory.create("*@span.category text in (食品, 日用品)");
    expect(c.findIn(root)?.textContent).toBe("日用品");
  });
});

describe("DispCriterion", () => {
  const factory = new CriterionFactory();

  it("findIn matches descendant text with hint and value", () => {
    const root = document.createElement("div");
    root.innerHTML = `<div>価格 80円</div><div>在庫 3</div>`;
    const c = factory.create("*~価格 <= 100円");
    expect(c.findIn(root)?.textContent).toContain("80");
  });

  it("findIn matches in-list via factory", () => {
    const root = document.createElement("div");
    root.innerHTML = `<div>価格 80円</div><div>在庫 3</div>`;
    const c = factory.create("*~価格 in (80円, 90円)");
    expect(c.findIn(root)?.textContent).toContain("80");
  });

  it("table では th ヒントに対応する td を評価する", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <table>
        <thead><tr><th>商品名</th><th>価格</th></tr></thead>
        <tbody>
          <tr><td>Apple</td><td>120円</td></tr>
          <tr><td>Banana</td><td>80円</td></tr>
        </tbody>
      </table>
    `;
    const rows = root.querySelectorAll("tbody tr");
    const c = factory.create("*~価格 <= 100円");
    expect(c.findIn(rows[0] as HTMLElement)).toBeUndefined();
    expect(c.findIn(rows[1] as HTMLElement)?.textContent).toContain("80");
  });

  it("thead がなくても先頭 tr の th をヘッダーとして使う", () => {
    const root = document.createElement("div");
    root.innerHTML = `
      <table>
        <tr><th>商品名</th><th>価格</th></tr>
        <tr><td>Apple</td><td>120円</td></tr>
        <tr><td>Banana</td><td>80円</td></tr>
      </table>
    `;
    const rows = root.querySelectorAll("tr");
    const c = factory.create("*~価格 <= 100円");
    expect(c.findIn(rows[1] as HTMLElement)).toBeUndefined();
    expect(c.findIn(rows[2] as HTMLElement)?.textContent).toContain("80");
  });

  it("table で該当 th が無ければ通常の子孫テキスト探索へフォールバックする", () => {
    const row = document.createElement("tr");
    row.innerHTML = `<td><span>価格 80円</span></td>`;
    const c = factory.create("*~価格 <= 100円");
    expect(c.findIn(row)?.textContent).toContain("80");
  });
});



