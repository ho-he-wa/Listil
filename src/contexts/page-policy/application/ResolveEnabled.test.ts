import { describe, expect, it } from "vitest";
import { resolveEnabled } from "./ResolveEnabled";

describe("resolveEnabled", () => {
  it("uses page setting when present", () => {
    expect(resolveEnabled({ enabled: false })).toBe(false);
    expect(resolveEnabled({ enabled: true })).toBe(true);
  });

  it("defaults to true when page setting is missing", () => {
    expect(resolveEnabled(null)).toBe(true);
    expect(resolveEnabled(undefined)).toBe(true);
  });
});
