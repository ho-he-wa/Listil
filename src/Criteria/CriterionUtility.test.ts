import { describe, expect, it } from "vitest";
import { CriterionUtility } from "@/Criteria/CriterionUtility";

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

  it("compares values with SI unit prefixes", () => {
    expect(util.match("2.5kg", ">", "2000g")).toBe(true);
    expect(util.match("5000mg", "==", "5g")).toBe(true);
    expect(util.match("1GB", ">", "999MB")).toBe(true);
  });

  it("returns false for invalid values or operators", () => {
    expect(util.match("abc", "==", "10")).toBe(false);
    expect(util.match("10", "==", "xyz")).toBe(false);
    expect(util.match("10", "???", "10")).toBe(false);
  });
});
