import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/Dom/dragAndDrop", () => ({
  dragAndDrop: () => ({ apply: vi.fn(), dispose: vi.fn() }),
}));

vi.mock("@/Dom/colorSelect", () => ({
  colorClassSelect: () => ({ apply: vi.fn() }),
}));

import { AdvancedSettingsModal } from "./AdvancedSettingsModal";
import type {
  FilterSettingInterface,
  ListSettingInterface,
} from "@/contexts/list-settings/domain/FilterSetting";
import { defaultSetting } from "@/contexts/list-settings/domain/FilterSetting";
import * as selectionToPatternInput from "./selectionToPatternInput";

function makeListSetting(): ListSettingInterface<FilterSettingInterface> {
  return {
    listId: "list-1",
    filterSettingSet: {
      setting1: {
        name: "Default",
        list: [{ ...defaultSetting, regex: /foo/ }],
      },
    },
  };
}

describe("AdvancedSettingsModal", () => {
  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it("クリップボード貼り付けで文字列をリテラルとして入力し onchange する", async () => {
    vi.spyOn(
      selectionToPatternInput,
      "readTrimmedClipboardText"
    ).mockResolvedValue("price (tax)");
    const onchange = vi.fn();
    const listSetting = makeListSetting();
    const modal = new AdvancedSettingsModal(listSetting, "setting1", onchange);
    modal.open();

    const root = document.body.querySelector('[data-name="listil-modal"]')!;
    const input = root.querySelector<HTMLInputElement>(
      'input[name="listil-pattern-input"]'
    )!;
    const paste = root.querySelector<HTMLButtonElement>(
      '[name="listil-clipboard-paste"]'
    )!;
    paste.click();
    await vi.waitFor(() => {
      expect(input.value).toBe("price (tax)");
    });

    expect(listSetting.filterSettingSet.setting1.list[0].pattern).toBe(
      "price (tax)"
    );
    expect(listSetting.filterSettingSet.setting1.list[0].useRegex).toBe(false);
    expect(listSetting.filterSettingSet.setting1.list[0].regex?.source).toBe(
      "price \\(tax\\)"
    );
    expect(onchange).toHaveBeenCalled();
  });

  it("正規表現ONのときクリップボード貼り付けはメタ文字をエスケープする", async () => {
    vi.spyOn(
      selectionToPatternInput,
      "readTrimmedClipboardText"
    ).mockResolvedValue("price (tax)");
    const onchange = vi.fn();
    const listSetting = makeListSetting();
    listSetting.filterSettingSet.setting1.list[0].useRegex = true;
    const modal = new AdvancedSettingsModal(listSetting, "setting1", onchange);
    modal.open();

    const root = document.body.querySelector('[data-name="listil-modal"]')!;
    const input = root.querySelector<HTMLInputElement>(
      'input[name="listil-pattern-input"]'
    )!;
    const paste = root.querySelector<HTMLButtonElement>(
      '[name="listil-clipboard-paste"]'
    )!;
    paste.click();
    await vi.waitFor(() => {
      expect(input.value).toBe("price \\(tax\\)");
    });

    expect(listSetting.filterSettingSet.setting1.list[0].useRegex).toBe(true);
    expect(listSetting.filterSettingSet.setting1.list[0].regex?.source).toBe(
      "price \\(tax\\)"
    );
    expect(onchange).toHaveBeenCalled();
  });

  it("空のクリップボードでは条件欄を変更しない", async () => {
    vi.spyOn(
      selectionToPatternInput,
      "readTrimmedClipboardText"
    ).mockResolvedValue(null);
    const onchange = vi.fn();
    const listSetting = makeListSetting();
    const modal = new AdvancedSettingsModal(listSetting, "setting1", onchange);
    modal.open();

    const root = document.body.querySelector('[data-name="listil-modal"]')!;
    const input = root.querySelector<HTMLInputElement>(
      'input[name="listil-pattern-input"]'
    )!;
    const before = input.value;
    const paste = root.querySelector<HTMLButtonElement>(
      '[name="listil-clipboard-paste"]'
    )!;
    paste.click();
    await Promise.resolve();
    await Promise.resolve();

    expect(input.value).toBe(before);
    expect(listSetting.filterSettingSet.setting1.list[0].regex?.source).toBe(
      "foo"
    );
    expect(onchange).not.toHaveBeenCalled();
  });

  it("右上の閉じるボタンでモーダルを閉じる", () => {
    const listSetting = makeListSetting();
    const modal = new AdvancedSettingsModal(listSetting, "setting1", vi.fn());
    modal.open();

    expect(
      document.body.querySelector('[data-name="listil-modal"]')
    ).not.toBeNull();
    expect(
      document.body.querySelector('[data-name="listil-overlay"]')
    ).toBeNull();
    expect(
      document.body.querySelector('button[name="close"]')
    ).toBeNull();

    const corner = document.body.querySelector<HTMLButtonElement>(
      'button[name="close-corner"]'
    )!;
    corner.click();
    expect(
      document.body.querySelector('[data-name="listil-modal"]')
    ).toBeNull();
  });
});
