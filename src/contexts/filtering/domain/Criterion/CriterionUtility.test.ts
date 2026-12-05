import { describe, expect, it } from "vitest";
import { CriterionUtility } from "./CriterionUtility";

describe("CriterionUtility", () => {
  const util = new CriterionUtility();

  it("compares plain numbers with operators", () => {
    expect(util.match("100", "==", "100")).toBe(true);
    expect(util.match("100", "=", "100")).toBe(true);
    expect(util.match("100", "!=", "99")).toBe(true);
    expect(util.match("50", ">", "40")).toBe(true);
    expect(util.match("50", ">=", "50")).toBe(true);
    expect(util.match("30", "<", "40")).toBe(true);
    expect(util.match("30", "<=", "30")).toBe(true);
  });

  it("compares known units within the same dimension", () => {
    expect(util.match("2.5kg", ">", "2000g")).toBe(true);
    expect(util.match("5000mg", "==", "5g")).toBe(true);
    expect(util.match("1GB", ">", "999MB")).toBe(true);
    expect(util.match("1500μg", "<", "2mg")).toBe(true);
  });

  it("rejects cross-dimension comparison (g vs GB)", () => {
    expect(util.match("5g", "==", "5GB")).toBe(false);
    expect(util.match("5g", "!=", "5GB")).toBe(false);
    expect(util.match("5g", "<", "5GB")).toBe(false);
  });

  it("compares Japanese scale units with each other and plain numbers", () => {
    expect(util.match("1.5万", "==", "15000")).toBe(true);
    expect(util.match("3千", "==", "0.3万")).toBe(true);
    expect(util.match("1億", ">", "9999万")).toBe(true);
    expect(util.match("1万", "==", "1GB")).toBe(false);
  });

  it("compares unknown units as raw numbers without scale", () => {
    expect(util.match("100foo", "==", "100")).toBe(true);
    expect(util.match("100foo", ">", "99")).toBe(true);
    expect(util.match("1G", "==", "1")).toBe(true);
  });

  it("compares strings with = and *= when not numeric", () => {
    expect(util.match("送料込・税込", "*=", "送料込")).toBe(true);
    expect(util.match("食品", "=", "食品")).toBe(true);
    expect(util.match("食品", "=", "日用品")).toBe(false);
  });

  it("matches in-list against numeric or string candidates", () => {
    expect(util.match("食品", "in", "(食品, 日用品)")).toBe(true);
    expect(util.match("雑貨", "in", "(食品, 日用品)")).toBe(false);
    expect(util.match("2", "in", "(1, 2, 3)")).toBe(true);
    expect(util.match("1.5万", "in", "(15000, 2万)")).toBe(true);
  });

  it("matches closed between for numbers and distances", () => {
    expect(util.match("1500", "between", "(1000, 3000)")).toBe(true);
    expect(util.match("1000", "between", "(1000, 3000)")).toBe(true);
    expect(util.match("3000", "between", "(1000, 3000)")).toBe(true);
    expect(util.match("999", "between", "(1000, 3000)")).toBe(false);
    expect(util.match("2.5km", "between", "(1km, 3km)")).toBe(true);
  });

  it("matches closed between for dates and times", () => {
    expect(
      util.match("2024-03-15", "between", "(2024-01-01, 2024-06-01)")
    ).toBe(true);
    expect(
      util.match("2024-01-01", "between", "(2024-01-01, 2024-06-01)")
    ).toBe(true);
    expect(
      util.match("2024-06-01", "between", "(2024-01-01, 2024-06-01)")
    ).toBe(true);
    expect(
      util.match("2024-07-01", "between", "(2024-01-01, 2024-06-01)")
    ).toBe(false);
    expect(util.match("12:30", "between", "(12:00, 18:00)")).toBe(true);
    expect(util.match("09:00", "between", "(12:00, 18:00)")).toBe(false);
  });

  it("rejects between when temporal kinds differ or only one side is temporal", () => {
    expect(util.match("12:30", "between", "(2024-01-01, 2024-06-01)")).toBe(
      false
    );
    expect(
      util.match("公開日2024-03-15", "between", "(2024-01-01, 2024-06-01)")
    ).toBe(false);
  });


  it("returns false for invalid values or operators", () => {
    expect(util.match("abc", "<=", "10")).toBe(false);
    expect(util.match("10", "<=", "xyz")).toBe(false);
    expect(util.match("10", "???", "10")).toBe(false);
  });

  it("compares dates with order operators", () => {
    expect(util.match("2024-01-15", "<=", "2024-12-01")).toBe(true);
    expect(util.match("2024/1/5", "<", "2024年2月1日")).toBe(true);
    expect(util.match("2024-06-01", ">", "2024-01-01")).toBe(true);
    expect(util.match("2024-01-15", "=", "2024/01/15")).toBe(true);
  });

  it("compares times and datetimes within the same kind", () => {
    expect(util.match("09:00", "<", "18:30")).toBe(true);
    expect(util.match("12:30:00", ">=", "12:30")).toBe(true);
    expect(util.match("2024-01-15 10:00", "<", "2024-01-15T18:00")).toBe(
      true
    );
  });

  it("rejects cross-kind temporal comparison", () => {
    expect(util.match("2024-01-15", "<=", "12:30")).toBe(false);
    expect(util.match("2024-01-15", "<", "2024-01-15 12:30")).toBe(false);
  });

  it("does not fall back to year-only numeric when one side is a date", () => {
    expect(util.match("公開日2024-07-15", "<=", "2024-06-01")).toBe(false);
    expect(util.match("2024-07-15", "<=", "2024-06-01")).toBe(false);
  });

  it("keeps numeric comparisons for distances and amounts", () => {
    expect(util.match("2.5km", "<=", "3km")).toBe(true);
    expect(util.match("100円", ">", "50")).toBe(true);
  });
});

