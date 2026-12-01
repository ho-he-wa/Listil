import { describe, expect, it } from "vitest";
import { defaultSetting } from "./FilterSetting";
import type { FilterSettingSet } from "./FilterSetting";
import {
  deserializeFilterSettingSet,
  serializeFilterSettingSet,
} from "./serializeFilterSetting";

describe("serializeFilterSettingSet", () => {
  it("RegExp を source/flags に落として往復できる", () => {
    const original: FilterSettingSet = {
      setting1: {
        name: "Default",
        list: [
          {
            ...defaultSetting,
            pattern: "foo",
            useRegex: true,
            regex: /foo/i,
            criterion: "foo",
          },
        ],
      },
    };

    const serialized = serializeFilterSettingSet(original);
    expect(serialized.setting1.list[0].regexSource).toBe("foo");
    expect(serialized.setting1.list[0].regexFlags).toBe("i");

    const restored = deserializeFilterSettingSet(serialized);
    expect(restored.setting1.name).toBe("Default");
    expect(restored.setting1.list[0].pattern).toBe("foo");
    expect(restored.setting1.list[0].useRegex).toBe(true);
    expect(restored.setting1.list[0].regex?.source).toBe("foo");
    expect(restored.setting1.list[0].regex?.flags).toBe("i");
  });

  it("list が配列でないプロファイルは空リストにする", () => {
    const restored = deserializeFilterSettingSet({
      broken: {
        name: "Broken",
        // 旧データ・不正 JSON 向け
        list: null as unknown as [],
      },
    });
    expect(restored.broken.list).toEqual([]);
  });
});
