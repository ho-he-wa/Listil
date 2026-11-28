import { describe, expect, it, vi } from "vitest";
import {
  escapeAsRegexLiteral,
  readTrimmedSelection,
} from "./selectionToPatternInput";

describe("escapeAsRegexLiteral", () => {
  it("escapes regex metacharacters", () => {
    expect(escapeAsRegexLiteral("a+b(c)")).toBe("a\\+b\\(c\\)");
    expect(escapeAsRegexLiteral("foo")).toBe("foo");
  });
});

describe("readTrimmedSelection", () => {
  it("returns null for empty selection", () => {
    expect(readTrimmedSelection(() => null)).toBeNull();
    expect(
      readTrimmedSelection(
        () => ({ toString: () => "   " }) as unknown as Selection
      )
    ).toBeNull();
  });

  it("returns trimmed text", () => {
    expect(
      readTrimmedSelection(
        () => ({ toString: () => "  hello  " }) as unknown as Selection
      )
    ).toBe("hello");
  });
});
