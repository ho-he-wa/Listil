import { describe, expect, it } from "vitest";
import {
  escapeAsRegexLiteral,
  readTrimmedClipboardText,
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

describe("readTrimmedClipboardText", () => {
  it("returns trimmed clipboard text", async () => {
    expect(await readTrimmedClipboardText(async () => "  hello  ")).toBe(
      "hello"
    );
  });

  it("returns null for empty or failed read", async () => {
    expect(await readTrimmedClipboardText(async () => "   ")).toBeNull();
    expect(
      await readTrimmedClipboardText(async () => {
        throw new Error("denied");
      })
    ).toBeNull();
  });
});
