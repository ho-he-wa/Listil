import { describe, expect, it } from "vitest";
import { defaultSetting } from "./FilterSetting";
import type { ListSettingInterface } from "./FilterSetting";
import { mergeListSettings } from "./mergeListSettings";

describe("mergeListSettings", () => {
  it("merges filterSettingSet without dropping base keys", () => {
    const base: ListSettingInterface = {
      listId: "list-0",
      filterSettingSet: {
        setting1: { name: "a", list: [{ ...defaultSetting }] },
      },
    };
    const override: Partial<ListSettingInterface> = {
      name: "merged",
      filterSettingSet: {
        setting2: { name: "b", list: [{ ...defaultSetting, hide: true }] },
      },
    };
    const merged = mergeListSettings(base, override);
    expect(merged.name).toBe("merged");
    expect(merged.filterSettingSet.setting1).toBeTruthy();
    expect(merged.filterSettingSet.setting2).toBeTruthy();
  });
});
