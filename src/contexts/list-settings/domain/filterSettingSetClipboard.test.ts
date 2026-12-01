import { describe, expect, it, vi } from "vitest";
import { defaultSetting } from "./FilterSetting";
import type { FilterSettingSet } from "./FilterSetting";
import {
  copyFilterSettingSetToClipboard,
  decodeFilterSettingSetClipboard,
  encodeFilterSettingSetClipboard,
  FILTER_SETTING_SET_CLIPBOARD_FORMAT,
  FILTER_SETTING_SET_CLIPBOARD_VERSION,
  pasteFilterSettingSetFromClipboard,
} from "./filterSettingSetClipboard";

function sampleSet(): FilterSettingSet {
  return {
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
    setting2: {
      name: "Work",
      list: [{ ...defaultSetting, pattern: "bar", criterion: "bar" }],
    },
  };
}

describe("filterSettingSetClipboard", () => {
  it("encode/decode で全プロファイルを往復する", () => {
    const encoded = encodeFilterSettingSetClipboard(sampleSet());
    const payload = JSON.parse(encoded) as {
      format: string;
      version: number;
      filterSettingSet: unknown;
      listId?: string;
    };
    expect(payload.format).toBe(FILTER_SETTING_SET_CLIPBOARD_FORMAT);
    expect(payload.version).toBe(FILTER_SETTING_SET_CLIPBOARD_VERSION);
    expect(payload.listId).toBeUndefined();

    const decoded = decodeFilterSettingSetClipboard(encoded);
    expect(Object.keys(decoded)).toEqual(["setting1", "setting2"]);
    expect(decoded.setting1.name).toBe("Default");
    expect(decoded.setting1.list[0].regex?.source).toBe("foo");
    expect(decoded.setting2.name).toBe("Work");
    expect(decoded.setting2.list[0].pattern).toBe("bar");
  });

  it("format が違うと拒否する", () => {
    expect(() =>
      decodeFilterSettingSetClipboard(
        JSON.stringify({
          format: "other",
          version: 1,
          filterSettingSet: {},
        })
      )
    ).toThrow(/not Listil filter settings/);
  });

  it("不正 JSON を拒否する", () => {
    expect(() => decodeFilterSettingSetClipboard("not-json")).toThrow(
      /not valid JSON/
    );
  });

  it("copy は writeText に JSON を渡す", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    await copyFilterSettingSetToClipboard(sampleSet(), writeText);
    expect(writeText).toHaveBeenCalledTimes(1);
    const text = writeText.mock.calls[0][0] as string;
    expect(JSON.parse(text).format).toBe(FILTER_SETTING_SET_CLIPBOARD_FORMAT);
  });

  it("paste は readText の JSON を復元する", async () => {
    const text = encodeFilterSettingSetClipboard(sampleSet());
    const readText = vi.fn().mockResolvedValue(text);
    const set = await pasteFilterSettingSetFromClipboard(readText);
    expect(set.setting1.name).toBe("Default");
    expect(set.setting2.list[0].pattern).toBe("bar");
  });
});
