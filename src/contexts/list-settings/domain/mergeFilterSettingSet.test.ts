import { describe, expect, it } from "vitest";
import { mergeFilterSettingSet } from "./mergeFilterSettingSet";
import type { FilterSettingInterface } from "./FilterSetting";
import { defaultSetting } from "./FilterSetting";

describe("mergeFilterSettingSet", () => {
  it("衝突する複数キーを同一ミリ秒でも別キーで保持する", () => {
    const base = {
      setting1: { name: "A", list: [{ ...defaultSetting }] },
      setting2: { name: "B", list: [{ ...defaultSetting }] },
    };
    const override = {
      setting1: {
        name: "A2",
        list: [{ ...defaultSetting, hide: true }] as FilterSettingInterface[],
      },
      setting2: {
        name: "B2",
        list: [
          { ...defaultSetting, highlight: true },
        ] as FilterSettingInterface[],
      },
    };

    const merged = mergeFilterSettingSet(base, override);
    const values = Object.values(merged);
    expect(values).toHaveLength(4);
    expect(values.some((v) => v.name === "A2")).toBe(true);
    expect(values.some((v) => v.name === "B2")).toBe(true);
    expect(values.some((v) => v.name === "A")).toBe(true);
    expect(values.some((v) => v.name === "B")).toBe(true);
  });
});
