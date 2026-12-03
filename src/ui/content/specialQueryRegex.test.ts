import { describe, expect, it } from "vitest";
import {
  buildHintCriterion,
} from "./criterionHintPick";
import { isSpecialQueryInput } from "./parsePatternInput";
import {
  escapeAsRegexLiteral,
  unescapeRegexLiteral,
} from "./selectionToPatternInput";

describe("isSpecialQueryInput", () => {
  it("is true for * 始まり (ignoring surrounding spaces)", () => {
    expect(isSpecialQueryInput("*~Distance = 2.0km")).toBe(true);
    expect(isSpecialQueryInput("  *@li attr(data-id) in (1, 2)")).toBe(true);
  });

  it("is false for plain keywords and empty input", () => {
    expect(isSpecialQueryInput("2.0km")).toBe(false);
    expect(isSpecialQueryInput("apple|orange")).toBe(false);
    expect(isSpecialQueryInput("")).toBe(false);
  });
});

describe("unescapeRegexLiteral", () => {
  it("reverses escapeAsRegexLiteral", () => {
    const samples = ["2.0km", "a|b", "(x)[y]{z}", "C:\\dir", "$5 ^ +1 ?"];
    for (const s of samples) {
      expect(unescapeRegexLiteral(escapeAsRegexLiteral(s))).toBe(s);
    }
  });

  it("leaves text without escapes unchanged", () => {
    expect(unescapeRegexLiteral("2.0km")).toBe("2.0km");
  });
});

describe("buildHintCriterion with regex option", () => {
  it("unescapes a picked keyword when regex is on", () => {
    expect(
      buildHintCriterion("Distance", "2\\.0km", { useRegex: true })
    ).toBe("*~Distance *= 2.0km");
  });

  it("keeps the keyword as typed when regex is off", () => {
    expect(
      buildHintCriterion("Distance", "2\\.0km", { useRegex: false })
    ).toBe("*~Distance *= 2\\.0km");
  });
});
