import { afterEach, describe, expect, it } from "vitest";
import {
  expandWordInText,
  hintRangeAtPoint,
  hintTextAtPoint,
  isWordChar,
} from "./expandWordAtPoint";

type DocWithCaret = Document & {
  caretRangeFromPoint?: (x: number, y: number) => Range | null;
};
// jsdom には caretRangeFromPoint が無いので、テストごとに差し込んで外す


function withCaretAt(node: Node, offset: number): void {
  const range = document.createRange();
  range.setStart(node, offset);
  range.collapse(true);
  (document as DocWithCaret).caretRangeFromPoint = () => range;
}

afterEach(() => {
  Reflect.deleteProperty(document, "caretRangeFromPoint");
  document.body.innerHTML = "";
});

describe("hintTextAtPoint", () => {
  it("uses the whole inline element text (no word split)", () => {
    document.body.innerHTML =
      "<div><span>事業所名</span> <span>青葉商事</span></div>";
    const text = document.querySelector("span")!.firstChild!;
    withCaretAt(text, 1);
    expect(hintTextAtPoint(0, 0)).toBe("事業所名");
  });

  it("takes the character run when the parent is a block element", () => {
    document.body.innerHTML = "<ul><li>Cafe D Distance 1.0km</li></ul>";
    const text = document.querySelector("li")!.firstChild!;
    withCaretAt(text, 8);
    expect(hintTextAtPoint(0, 0)).toBe("Distance");
  });

  it("takes the character run when the inline text is too long", () => {
    document.body.innerHTML =
      "<span>a long description text that exceeds the limit here</span>";
    const text = document.querySelector("span")!.firstChild!;
    withCaretAt(text, 2);
    expect(hintTextAtPoint(0, 0)).toBe("long");
  });

  it("returns null when no caret position is available", () => {
    document.body.innerHTML = "<span>事業所名</span>";
    expect(hintTextAtPoint(0, 0)).toBeNull();
  });
});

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

describe("hintRangeAtPoint", () => {
  it("returns the whole inline element range, matching hintTextAtPoint", () => {
    document.body.innerHTML =
      "<div><span>事業所名</span> <span>青葉商事</span></div>";
    const text = document.querySelector("span")!.firstChild!;
    withCaretAt(text, 1);
    const range = hintRangeAtPoint(0, 0);
    expect(range?.toString()).toBe("事業所名");
    expect(range?.toString()).toBe(hintTextAtPoint(0, 0));
  });

  it("returns the character run range for a block parent", () => {
    document.body.innerHTML = "<ul><li>Cafe D Distance 1.0km</li></ul>";
    const text = document.querySelector("li")!.firstChild!;
    withCaretAt(text, 8);
    const range = hintRangeAtPoint(0, 0);
    expect(range?.toString()).toBe("Distance");
    expect(range?.toString()).toBe(hintTextAtPoint(0, 0));
  });

  it("returns null without a caret", () => {
    expect(hintRangeAtPoint(0, 0)).toBeNull();
  });
});
