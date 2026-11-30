import { describe, expect, it } from "vitest";
import {
  expandWordInText,
  isWordChar,
} from "./expandWordAtPoint";

describe("isWordChar", () => {
  it("accepts letters, numbers, marks; rejects space and punctuation", () => {
    expect(isWordChar("a")).toBe(true);
    expect(isWordChar("7")).toBe(true);
    expect(isWordChar("あ")).toBe(true);
    expect(isWordChar("漢")).toBe(true);
    expect(isWordChar(" ")).toBe(false);
    expect(isWordChar("、")).toBe(false);
    expect(isWordChar("(")).toBe(false);
  });
});

describe("expandWordInText", () => {
  it("expands ASCII word with Segmenter disabled (run fallback)", () => {
    const got = expandWordInText("hello world", 1, () => null);
    expect(got).toEqual({ start: 0, end: 5, text: "hello" });
  });

  it("expands Japanese kana/kanji run without Segmenter", () => {
    const got = expandWordInText("価格、税込", 1, () => null);
    expect(got).toEqual({ start: 0, end: 2, text: "価格" });
  });

  it("returns null on whitespace or punctuation", () => {
    expect(expandWordInText("a b", 1, () => null)).toBeNull();
    expect(expandWordInText("a、b", 1, () => null)).toBeNull();
  });

  it("uses Segmenter word-like segment when available", () => {
    if (typeof Intl === "undefined" || !("Segmenter" in Intl)) {
      return;
    }
    const got = expandWordInText("hello world", 1);
    expect(got?.text).toBe("hello");
  });

  it("handles offset at end of text", () => {
    const got = expandWordInText("foo", 3, () => null);
    expect(got).toEqual({ start: 0, end: 3, text: "foo" });
  });
});
