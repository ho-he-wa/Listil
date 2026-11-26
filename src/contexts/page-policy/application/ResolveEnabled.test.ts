import { describe, expect, it } from "vitest";
import { resolveEnabled } from "./ResolveEnabled";

describe("resolveEnabled", () => {
  it("prefers page setting over global", () => {
    expect(resolveEnabled({ enabled: false }, { enabled: true })).toBe(false);
    expect(resolveEnabled({ enabled: true }, { enabled: false })).toBe(true);
  });

  it("falls back to global then true", () => {
    expect(resolveEnabled(undefined, { enabled: false })).toBe(false);
    expect(resolveEnabled(null, null)).toBe(true);
    expect(resolveEnabled(undefined, undefined)).toBe(true);
  });
});
