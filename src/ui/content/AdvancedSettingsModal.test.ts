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
import * as filterSettingSetClipboard from "@/contexts/list-settings/domain/filterSettingSetClipboard";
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

  it("初期表示では名前入力を隠しselectと改名・DuplicateとMoreだけ見せる", () => {
    const modal = new AdvancedSettingsModal(
      makeListSetting(),
      "setting1",
      vi.fn()
    );
    modal.open();

    const root = document.body.querySelector('[data-name="listil-modal"]')!;
    expect(
      root.querySelector<HTMLSelectElement>('select[name="setting-select"]')
        ?.hidden
    ).toBe(false);
    expect(
      root.querySelector<HTMLButtonElement>('button[name="rename-setting"]')
        ?.hidden
    ).toBe(false);
    expect(
      root.querySelector<HTMLInputElement>('[name="setting-name"]')?.hidden
    ).toBe(true);
    expect(
      root.querySelector('button[name="add-setting"]')?.textContent
    ).toBe("Duplicate");
    expect(
      root.querySelector("details.listil-settings-more")
    ).not.toBeNull();
  });

  it("Duplicateで現在の設定セットを複製して切り替える", () => {
    const onchange = vi.fn();
    const listSetting = makeListSetting();
    const modal = new AdvancedSettingsModal(listSetting, "setting1", onchange);
    modal.open();

    const root = document.body.querySelector('[data-name="listil-modal"]')!;
    const add = root.querySelector<HTMLButtonElement>(
      'button[name="add-setting"]'
    )!;
    expect(add.textContent).toBe("Duplicate");
    add.click();

    const keys = Object.keys(listSetting.filterSettingSet);
    expect(keys).toHaveLength(2);
    const copiedKey = keys.find((k) => k !== "setting1")!;
    expect(listSetting.filterSettingSet[copiedKey].name).toBe("Default (Copy)");
    expect(listSetting.filterSettingSet[copiedKey].list[0].pattern).toBe(
      listSetting.filterSettingSet.setting1.list[0].pattern
    );

    const select = document.body.querySelector<HTMLSelectElement>(
      'select[name="setting-select"]'
    )!;
    expect(select.value).toBe(copiedKey);
    expect(onchange).toHaveBeenCalled();
  });

  it("改名ボタンから表示名を更新する", () => {
    const onchange = vi.fn();
    const listSetting = makeListSetting();
    const modal = new AdvancedSettingsModal(listSetting, "setting1", onchange);
    modal.open();

    const rename = document.body.querySelector<HTMLButtonElement>(
      'button[name="rename-setting"]'
    )!;
    rename.click();

    const nameInput = document.body.querySelector<HTMLInputElement>(
      '[name="setting-name"]'
    )!;
    expect(nameInput.hidden).toBe(false);
    nameInput.value = "Work filters";
    nameInput.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true })
    );

    expect(listSetting.filterSettingSet.setting1.name).toBe("Work filters");
    const select = document.body.querySelector<HTMLSelectElement>(
      'select[name="setting-select"]'
    )!;
    expect(select.selectedOptions[0]?.text).toBe("Work filters");
    expect(onchange).toHaveBeenCalled();
  });

  it("改名中にEscapeで取り消す", () => {
    const onchange = vi.fn();
    const listSetting = makeListSetting();
    const modal = new AdvancedSettingsModal(listSetting, "setting1", onchange);
    modal.open();

    document.body
      .querySelector<HTMLButtonElement>('button[name="rename-setting"]')!
      .click();
    const nameInput = document.body.querySelector<HTMLInputElement>(
      '[name="setting-name"]'
    )!;
    nameInput.value = "Should not keep";
    nameInput.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
    );

    expect(listSetting.filterSettingSet.setting1.name).toBe("Default");
    expect(nameInput.hidden).toBe(true);
    expect(onchange).not.toHaveBeenCalled();
  });

  it("Copy settings で全プロファイルをクリップボードへ書き出す", async () => {
    const copySpy = vi
      .spyOn(filterSettingSetClipboard, "copyFilterSettingSetToClipboard")
      .mockResolvedValue(undefined);
    const listSetting = makeListSetting();
    listSetting.filterSettingSet.setting2 = {
      name: "Work",
      list: [{ ...defaultSetting, pattern: "bar" }],
    };
    const modal = new AdvancedSettingsModal(listSetting, "setting1", vi.fn());
    modal.open();

    document.body
      .querySelector<HTMLButtonElement>('button[name="copy-settings"]')!
      .click();
    await vi.waitFor(() => {
      expect(copySpy).toHaveBeenCalledTimes(1);
    });
    expect(copySpy.mock.calls[0]![0]).toBe(listSetting.filterSettingSet);
  });

  it("Paste settings で確認後に全プロファイルを置き換える", async () => {
    vi.spyOn(
      filterSettingSetClipboard,
      "pasteFilterSettingSetFromClipboard"
    ).mockResolvedValue({
      imported: {
        name: "Imported",
        list: [{ ...defaultSetting, pattern: "imported" }],
      },
    });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const onchange = vi.fn();
    const listSetting = makeListSetting();
    const modal = new AdvancedSettingsModal(listSetting, "setting1", onchange);
    modal.open();

    document.body
      .querySelector<HTMLButtonElement>('button[name="paste-settings"]')!
      .click();
    await vi.waitFor(() => {
      expect(onchange).toHaveBeenCalled();
    });

    expect(Object.keys(listSetting.filterSettingSet)).toEqual(["imported"]);
    expect(listSetting.filterSettingSet.imported.name).toBe("Imported");
    expect(listSetting.listId).toBe("list-1");
    const select = document.body.querySelector<HTMLSelectElement>(
      'select[name="setting-select"]'
    )!;
    expect(select.value).toBe("imported");
  });

  it("Paste settings で確認をキャンセルしたら何も変えない", async () => {
    vi.spyOn(
      filterSettingSetClipboard,
      "pasteFilterSettingSetFromClipboard"
    ).mockResolvedValue({
      imported: {
        name: "Imported",
        list: [{ ...defaultSetting, pattern: "imported" }],
      },
    });
    vi.spyOn(window, "confirm").mockReturnValue(false);
    const onchange = vi.fn();
    const listSetting = makeListSetting();
    const modal = new AdvancedSettingsModal(listSetting, "setting1", onchange);
    modal.open();

    document.body
      .querySelector<HTMLButtonElement>('button[name="paste-settings"]')!
      .click();
    await Promise.resolve();
    await Promise.resolve();

    expect(Object.keys(listSetting.filterSettingSet)).toEqual(["setting1"]);
    expect(listSetting.filterSettingSet.setting1.name).toBe("Default");
    expect(onchange).not.toHaveBeenCalled();
  });

  it("includesドロップダウンでチェックを切り替えると件数とis-activeが更新される", () => {
    const onchange = vi.fn();
    const listSetting = makeListSetting();
    const modal = new AdvancedSettingsModal(listSetting, "setting1", onchange);
    modal.open();

    const summary = document.body.querySelector<HTMLElement>(
      ".listil-includes-toggle"
    )!;
    const hiddenCheckbox = document.body.querySelector<HTMLInputElement>(
      'input[name="include-hidden-text"]'
    )!;
    const attrCheckbox = document.body.querySelector<HTMLInputElement>(
      'input[name="include-attributes"]'
    )!;

    expect(summary.textContent).toBe("+");
    expect(summary.classList.contains("is-active")).toBe(false);

    hiddenCheckbox.click();
    expect(summary.textContent).toBe("+1");
    expect(summary.classList.contains("is-active")).toBe(true);
    expect(summary.title).toContain("hidden");
    expect(listSetting.filterSettingSet.setting1.list[0].includeHiddenText).toBe(
      true
    );

    attrCheckbox.click();
    expect(summary.textContent).toBe("+2");
    expect(summary.title).toContain("attributes");
    expect(onchange).toHaveBeenCalledTimes(2);
  });

  it("フッターの Save で保存し、未保存表示（Save*）を切り替える", async () => {
    let dirty = false;
    const onchange = vi.fn(() => {
      dirty = true;
    });
    const save = vi.fn(async () => {
      dirty = false;
    });
    const modal = new AdvancedSettingsModal(
      makeListSetting(),
      "setting1",
      onchange,
      undefined,
      undefined,
      { isDirty: () => dirty, save }
    );
    modal.open();

    const saveBtn = document.body.querySelector<HTMLButtonElement>(
      'button[name="save-settings"]'
    )!;
    expect(saveBtn.textContent).toBe("Save");

    document.body
      .querySelector<HTMLInputElement>('input[name="include-hidden-text"]')!
      .click();
    expect(saveBtn.textContent).toBe("Save*");
    expect(saveBtn.classList.contains("is-dirty")).toBe(true);

    saveBtn.click();
    await vi.waitFor(() => {
      expect(save).toHaveBeenCalledTimes(1);
      expect(saveBtn.textContent).toBe("Save");
    });
    expect(saveBtn.classList.contains("is-dirty")).toBe(false);
  });
});
