import { describe, expect, it } from "vitest";
import { parsePatternInput, patternInputValue } from "./parsePatternInput";

describe("parsePatternInput", () => {
  it("treats empty as no condition", () => {
    expect(parsePatternInput("  ")).toEqual({
      ok: true,
      regex: null,
      criterion: "",
    });
  });

  it("treats leading * as criterion when valid", () => {
    expect(parsePatternInput("*@[data-price] <= 100")).toEqual({
      ok: true,
      regex: null,
      criterion: "*@[data-price] <= 100",
    });
  });

  it("rejects invalid special criterion", () => {
    expect(parsePatternInput("*nope")).toEqual({
      ok: false,
      regex: null,
      criterion: "",
    });
    expect(parsePatternInput("*@[data-price]")).toEqual({
      ok: false,
      regex: null,
      criterion: "",
    });
  });

  it("keyword mode escapes metacharacters as literal", () => {
    const result = parsePatternInput("a+b(c)", { useRegex: false });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.regex?.source).toBe("a\\+b\\(c\\)");
      expect(result.regex?.flags).toContain("i");
      expect(result.criterion).toBe("");
    }
  });

  it("regex mode parses with i flag", () => {
    const result = parsePatternInput("foo", { useRegex: true });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.regex?.source).toBe("foo");
      expect(result.regex?.flags).toContain("i");
      expect(result.criterion).toBe("");
    }
  });

  it("regex mode returns ok:false for invalid regex", () => {
    expect(parsePatternInput("(", { useRegex: true })).toEqual({
      ok: false,
      regex: null,
      criterion: "",
    });
  });

  it("keyword mode accepts characters that are invalid as regex", () => {
    const result = parsePatternInput("(", { useRegex: false });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.regex?.test("(")).toBe(true);
    }
  });
});

describe("patternInputValue", () => {
  it("prefers pattern, then criterion, then regex source", () => {
    expect(
      patternInputValue({ pattern: "p", criterion: "*~x", regex: /r/ })
    ).toBe("p");
    expect(
      patternInputValue({ pattern: "", criterion: "*~x", regex: /r/ })
    ).toBe("*~x");
    expect(
      patternInputValue({ pattern: "", criterion: "", regex: /r/ })
    ).toBe("r");
  });
});
