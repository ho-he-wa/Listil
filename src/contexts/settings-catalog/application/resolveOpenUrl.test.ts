import { describe, expect, it } from "vitest";
import { resolveOpenUrl } from "./resolveOpenUrl";

describe("resolveOpenUrl", () => {
  it("returns concrete http(s) URLs", () => {
    expect(resolveOpenUrl("https://example.com/path")).toBe(
      "https://example.com/path"
    );
  });

  it("rejects wildcards and non-http", () => {
    expect(resolveOpenUrl("https://example.com/*")).toBeNull();
    expect(resolveOpenUrl("https://example.com/?")).toBeNull();
    expect(resolveOpenUrl("file:///tmp/a")).toBeNull();
    expect(resolveOpenUrl("not a url")).toBeNull();
  });
});
