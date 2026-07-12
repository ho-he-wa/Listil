import { describe, expect, it } from "vitest";
import { LikeExp } from "@/RegExp/LikeExp";

describe("LikeExp", () => {
  it("matches wildcard *", () => {
    expect(LikeExp.of("file-*.txt").match("file-01.txt")).toBe(true);
    expect(LikeExp.of("file-*.txt").match("file-01.md")).toBe(false);
  });

  it("matches wildcard ?", () => {
    expect(LikeExp.of("a?c").match("abc")).toBe(true);
    expect(LikeExp.of("a?c").match("abbc")).toBe(false);
  });
});
