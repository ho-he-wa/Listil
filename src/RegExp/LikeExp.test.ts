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

  it("matches exact string without wildcards", () => {
    expect(LikeExp.of("exact").match("exact")).toBe(true);
    expect(LikeExp.of("exact").match("exactly")).toBe(false);
  });

  it("escapes regex metacharacters in the pattern", () => {
    expect(LikeExp.of("a+b.txt").match("a+b.txt")).toBe(true);
    expect(LikeExp.of("a+b.txt").match("aab.txt")).toBe(false);
  });

  it("supports ignoreCase option", () => {
    expect(LikeExp.of("Abc", { ignoreCase: true }).match("abc")).toBe(true);
    expect(LikeExp.of("Abc").match("abc")).toBe(false);
  });

  it("supports pathSafe so * does not cross /", () => {
    expect(LikeExp.of("dir/*", { pathSafe: true }).match("dir/file")).toBe(
      true
    );
    expect(LikeExp.of("dir/*", { pathSafe: true }).match("dir/sub/file")).toBe(
      false
    );
  });

  it("toRegExp returns an equivalent RegExp", () => {
    const re = LikeExp.of("pre-*").toRegExp();
    expect(re.test("pre-123")).toBe(true);
    expect(re.test("nopre-123")).toBe(false);
  });
});
