import { describe, expect, it } from "vitest";
import { parsePatternInput } from "./parsePatternInput";

describe("parsePatternInput", () => {
  it("treats empty as no condition", () => {
    expect(parsePatternInput("  ")).toEqual({
      ok: true,
      regex: null,
      criterion: "",
    });
  });

  it("treats leading * as criterion", () => {
    expect(parsePatternInput("*a:href=foo")).toEqual({
      ok: true,
      regex: null,
      criterion: "*a:href=foo",
    });
  });

  it("parses regex with i flag", () => {
    const result = parsePatternInput("foo");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.regex?.source).toBe("foo");
      expect(result.regex?.flags).toContain("i");
      expect(result.criterion).toBe("");
    }
  });

  it("returns ok:false for invalid regex", () => {
    expect(parsePatternInput("(")).toEqual({
      ok: false,
      regex: null,
      criterion: "",
    });
  });
});
