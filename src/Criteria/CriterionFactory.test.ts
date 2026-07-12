/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { AttrCriterion } from "@/Criteria/AttrCriterion";
import { CriterionFactory } from "@/Criteria/CriterionFactory";
import { DispCriterion } from "@/Criteria/DispCriterion";
import { InputCriterion } from "@/Criteria/InputCriterion";
import { SelectorCriterion } from "@/Criteria/SelectorCriterion";

describe("CriterionFactory", () => {
  const factory = new CriterionFactory();

  it("creates AttrCriterion for *a:", () => {
    expect(factory.create("*a:data-price <= 100")).toBeInstanceOf(
      AttrCriterion
    );
  });

  it("creates InputCriterion for *i:", () => {
    expect(factory.create("*i:product-price <= 100")).toBeInstanceOf(
      InputCriterion
    );
  });

  it("creates SelectorCriterion for *s:", () => {
    expect(factory.create("*s:div>span=>text <= 100")).toBeInstanceOf(
      SelectorCriterion
    );
  });

  it("creates DispCriterion for *d:", () => {
    expect(factory.create("*d:価格 <= 100円")).toBeInstanceOf(DispCriterion);
  });

  it("throws for unsupported prefix", () => {
    expect(() => factory.create("plain")).toThrow("not supported.");
  });
});

describe("AttrCriterion", () => {
  it("parses name, operator and value", () => {
    const c = AttrCriterion.from("*a:data-price <= 100");
    expect(c.name).toBe("data-price");
    expect(c.operator).toBe("<=");
    expect(c.value).toBe("100");
  });

  it("findInMap returns matched attribute value", () => {
    const c = AttrCriterion.from("*a:data-test <= 101");
    const map = new Map([
      ["data-test", "100"],
      ["data-other", "200"],
    ]);
    expect(c.findInMap(map)).toBe("100");
  });

  it("findInMap returns undefined when not matched", () => {
    const c = AttrCriterion.from("*a:data-test <= 50");
    const map = new Map([["data-test", "100"]]);
    expect(c.findInMap(map)).toBeUndefined();
  });

  it("findIn returns element with matching attribute value", () => {
    const root = document.createElement("div");
    root.innerHTML = `<span data-price="80">a</span><span data-price="120">b</span>`;
    const c = AttrCriterion.from("*a:data-price <= 100");
    const found = c.findIn(root);
    expect(found?.getAttribute("data-price")).toBe("80");
  });
});

describe("InputCriterion", () => {
  it("findIn matches form control by name and value", () => {
    const root = document.createElement("div");
    root.innerHTML = `<input name="product-price" value="80" /><input name="product-price" value="150" />`;
    const c = InputCriterion.from("*i:product-price <= 100");
    const found = c.findIn(root);
    expect(found).toBeInstanceOf(HTMLInputElement);
    expect((found as HTMLInputElement).value).toBe("80");
  });
});

describe("SelectorCriterion", () => {
  it("findIn matches selector text against numeric criterion", () => {
    const root = document.createElement("div");
    root.innerHTML = `<div><span class="price">80</span></div>`;
    const c = SelectorCriterion.from("*s:span.price=>text <= 100");
    expect(c.findIn(root)?.textContent).toBe("80");
  });
});

describe("DispCriterion", () => {
  it("findIn matches descendant text with hint and value", () => {
    const root = document.createElement("div");
    root.innerHTML = `<div>価格 80円</div><div>在庫 3</div>`;
    const c = DispCriterion.from("*d:価格 <= 100円");
    expect(c.findIn(root)?.textContent).toContain("80");
  });
});
