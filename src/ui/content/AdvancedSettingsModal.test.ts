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

  it("Selection ボタンで選択文字列をリテラルとして入力し onchange する", () => {
    const onchange = vi.fn();
    const listSetting = makeListSetting();
    const modal = new AdvancedSettingsModal(listSetting, "setting1", onchange);
    modal.open();

    vi.spyOn(window, "getSelection").mockReturnValue({
      toString: () => " price (tax) ",
    } as unknown as Selection);

    const root = document.body.querySelector('[data-name="listil-modal"]')!;
    const input = root.querySelector<HTMLInputElement>(
      'input[name="listil-pattern-input"]'
    )!;
    const paste = root.querySelector<HTMLButtonElement>(
      '[name="listil-selection-paste"]'
    )!;
    paste.dispatchEvent(new Event("pointerdown", { bubbles: true }));

    expect(input.value).toBe("price (tax)");
    expect(listSetting.filterSettingSet.setting1.list[0].pattern).toBe(
      "price (tax)"
    );
    expect(listSetting.filterSettingSet.setting1.list[0].useRegex).toBe(false);
    expect(listSetting.filterSettingSet.setting1.list[0].regex?.source).toBe(
      "price \\(tax\\)"
    );
    expect(onchange).toHaveBeenCalled();
  });

  it("正規表現ONのときスポイトはメタ文字をエスケープする", () => {
    const onchange = vi.fn();
    const listSetting = makeListSetting();
    listSetting.filterSettingSet.setting1.list[0].useRegex = true;
    const modal = new AdvancedSettingsModal(listSetting, "setting1", onchange);
    modal.open();

    vi.spyOn(window, "getSelection").mockReturnValue({
      toString: () => " price (tax) ",
    } as unknown as Selection);

    const root = document.body.querySelector('[data-name="listil-modal"]')!;
    const input = root.querySelector<HTMLInputElement>(
      'input[name="listil-pattern-input"]'
    )!;
    const paste = root.querySelector<HTMLButtonElement>(
      '[name="listil-selection-paste"]'
    )!;
    paste.dispatchEvent(new Event("pointerdown", { bubbles: true }));

    expect(input.value).toBe("price \\(tax\\)");
    expect(listSetting.filterSettingSet.setting1.list[0].useRegex).toBe(true);
    expect(listSetting.filterSettingSet.setting1.list[0].regex?.source).toBe(
      "price \\(tax\\)"
    );
    expect(onchange).toHaveBeenCalled();
  });

  it("空選択では条件欄を変更しない", () => {
    const onchange = vi.fn();
    const listSetting = makeListSetting();
    const modal = new AdvancedSettingsModal(listSetting, "setting1", onchange);
    modal.open();

    vi.spyOn(window, "getSelection").mockReturnValue({
      toString: () => "   ",
    } as unknown as Selection);

    const root = document.body.querySelector('[data-name="listil-modal"]')!;
    const input = root.querySelector<HTMLInputElement>(
      'input[name="listil-pattern-input"]'
    )!;
    const before = input.value;
    const paste = root.querySelector<HTMLButtonElement>(
      '[name="listil-selection-paste"]'
    )!;
    paste.dispatchEvent(new Event("pointerdown", { bubbles: true }));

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
