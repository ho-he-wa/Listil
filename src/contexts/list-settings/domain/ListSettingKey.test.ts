import { describe, expect, it } from "vitest";
import { rewriteListSettingKey } from "./ListSettingKey";

describe("rewriteListSettingKey", () => {
  it("rewrites only the URL pattern segment", () => {
    expect(
      rewriteListSettingKey(
        "listSettings:https://a.com/*#list-0",
        "https://a.com/*",
        "https://b.com/*"
      )
    ).toBe("listSettings:https://b.com/*#list-0");
  });

  it("throws when the key does not match the old pattern prefix", () => {
    expect(() =>
      rewriteListSettingKey(
        "listSettings:https://a.com/foobar#list-0",
        "https://a.com/foo",
        "https://a.com/x"
      )
    ).toThrow(/does not start with expected prefix/);
  });
});
