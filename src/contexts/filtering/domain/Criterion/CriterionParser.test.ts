import { describe, expect, it } from "vitest";
import { parseCriterion } from "./CriterionParser";

describe("parseCriterion", () => {
  it("parses query atom with text extract", () => {
    expect(parseCriterion("*@span.price text <= 100")).toEqual({
      type: "atom",
      atom: {
        type: "query",
        selector: "span.price",
        extract: { kind: "text" },
        operator: "<=",
        rhs: "100",
      },
    });
  });

  it("parses attribute omit sugar", () => {
    expect(parseCriterion("*@[data-price] <= 100")).toEqual({
      type: "atom",
      atom: {
        type: "query",
        selector: "[data-price]",
        extract: { kind: "attr", name: "data-price" },
        operator: "<=",
        rhs: "100",
      },
    });
  });

  it("parses value extract and *= operator", () => {
    expect(
      parseCriterion('*@[name="product-price"] value *= 80')
    ).toEqual({
      type: "atom",
      atom: {
        type: "query",
        selector: '[name="product-price"]',
        extract: { kind: "value" },
        operator: "*=",
        rhs: "80",
      },
    });
  });

  it("parses child combinator in selector without treating > as operator", () => {
    expect(
      parseCriterion(
        "*@div.field:nth-child(2) > span.field-val text *= 1,150円"
      )
    ).toEqual({
      type: "atom",
      atom: {
        type: "query",
        selector: "div.field:nth-child(2) > span.field-val",
        extract: { kind: "text" },
        operator: "*=",
        rhs: "1,150円",
      },
    });
  });

  it("parses disp hint atom", () => {
    expect(parseCriterion("*~価格 <= 100円")).toEqual({
      type: "atom",
      atom: {
        type: "disp",
        hint: "価格",
        operator: "<=",
        rhs: "100円",
      },
    });
  });


  it("parses in-list operator", () => {
    expect(
      parseCriterion("*@span.category text in (食品, 日用品)")
    ).toEqual({
      type: "atom",
      atom: {
        type: "query",
        selector: "span.category",
        extract: { kind: "text" },
        operator: "in",
        rhs: "(食品, 日用品)",
      },
    });
  });

  it("rejects empty in-list", () => {
    expect(() =>
      parseCriterion("*@span.category text in ()")
    ).toThrow(/invalid in-list/);
  });

  it("parses between with exactly two bounds", () => {
    expect(
      parseCriterion("*~公開日 between (2024-01-01, 2024-06-01)")
    ).toEqual({
      type: "atom",
      atom: {
        type: "disp",
        hint: "公開日",
        operator: "between",
        rhs: "(2024-01-01, 2024-06-01)",
      },
    });
    expect(
      parseCriterion("*@span.price text between (1000, 3000)")
    ).toEqual({
      type: "atom",
      atom: {
        type: "query",
        selector: "span.price",
        extract: { kind: "text" },
        operator: "between",
        rhs: "(1000, 3000)",
      },
    });
  });

  it("rejects between rhs that is not exactly two items", () => {
    expect(() =>
      parseCriterion("*~公開日 between (2024-01-01)")
    ).toThrow(/invalid between/);
    expect(() =>
      parseCriterion("*~公開日 between (2024-01-01, 2024-06-01, 2024-12-01)")
    ).toThrow(/invalid between/);
    expect(() => parseCriterion("*~公開日 between ()")).toThrow(
      /invalid between/
    );
  });

  it("rejects grouped expressions", () => {
    expect(() => parseCriterion("*(@a text <= 1)")).toThrow(
      /not supported yet/
    );
  });
});

