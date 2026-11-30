import { describe, expect, it, vi } from "vitest";

const { mockReadClipboard } = vi.hoisted(() => ({
  mockReadClipboard: vi.fn(async (): Promise<string | null> => "price (tax)"),
}));

vi.mock("./selectionToPatternInput", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./selectionToPatternInput")>();
  return {
    ...actual,
    readTrimmedClipboardText: mockReadClipboard,
  };
});

import { ControlFactory } from "./ControlFactory";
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
      setting2: {
        name: "Alt",
        list: [{ ...defaultSetting, regex: /bar/, highlight: true }],
      },
    },
  };
}

describe("ControlFactory", () => {
  it("依存注入した applyFilter がチェック変更で呼ばれる", async () => {
    const applyFilter = vi.fn();
    const factory = new ControlFactory({
      applyFilter,
      saveListSetting: vi.fn(),
      openAdvancedSettings: vi.fn(),
    });
    const list = document.createElement("ul");
    list.id = "list-1";
    const controls = await factory.createFilterControls(
      list,
      makeListSetting()
    );

    const highlight = controls.querySelector<HTMLInputElement>(
      'input[name="highlight"]'
    )!;
    highlight.checked = true;
    highlight.dispatchEvent(new Event("change"));

    expect(applyFilter).toHaveBeenCalled();
    expect(applyFilter.mock.calls[0][0]).toBe(list);
  });

  it("不正な正規表現では既存設定を壊さない", async () => {
    const applyFilter = vi.fn();
    const factory = new ControlFactory({
      applyFilter,
      saveListSetting: vi.fn(),
      openAdvancedSettings: vi.fn(),
    });
    const list = document.createElement("ul");
    list.id = "list-1";
    const listSetting = makeListSetting();
    const controls = await factory.createFilterControls(list, listSetting);

    const input = controls.querySelector<HTMLInputElement>(
      'input[name="listil-pattern-input"]'
    )!;
    controls
      .querySelector<HTMLButtonElement>('[name="listil-use-regex"]')!
      .click();
    applyFilter.mockClear();
    input.value = "(";
    input.dispatchEvent(new Event("change"));

    expect(listSetting.filterSettingSet.setting1.list[0].useRegex).toBe(true);
    expect(listSetting.filterSettingSet.setting1.list[0].regex?.source).toBe(
      "foo"
    );
    expect(applyFilter).not.toHaveBeenCalled();
  });

  it("編集すると Save が未保存表示になり、Save 成功で消える", async () => {
    const saveListSetting = vi.fn().mockResolvedValue(undefined);
    const factory = new ControlFactory({
      applyFilter: vi.fn(),
      saveListSetting,
      openAdvancedSettings: vi.fn(),
    });
    const list = document.createElement("ul");
    list.id = "list-1";
    const controls = await factory.createFilterControls(
      list,
      makeListSetting()
    );
    const save = controls.querySelector<HTMLButtonElement>(
      '[name="listil-save-button"]'
    )!;
    expect(save.textContent).toBe("Save");
    expect(save.classList.contains("is-dirty")).toBe(false);

    const highlight = controls.querySelector<HTMLInputElement>(
      'input[name="highlight"]'
    )!;
    highlight.checked = true;
    highlight.dispatchEvent(new Event("change"));
    expect(save.textContent).toBe("Save*");
    expect(save.classList.contains("is-dirty")).toBe(true);

    save.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(saveListSetting).toHaveBeenCalled();
    expect(save.textContent).toBe("Save");
    expect(save.classList.contains("is-dirty")).toBe(false);
  });

  it("Save で saveListSetting が呼ばれる", async () => {
    const saveListSetting = vi.fn();
    const factory = new ControlFactory({
      applyFilter: vi.fn(),
      saveListSetting,
      openAdvancedSettings: vi.fn(),
    });
    const list = document.createElement("ul");
    list.id = "list-1";
    const listSetting = makeListSetting();
    const controls = await factory.createFilterControls(list, listSetting);

    const save = controls.querySelector<HTMLButtonElement>(
      '[name="listil-save-button"]'
    )!;
    save.click();
    await Promise.resolve();

    expect(saveListSetting).toHaveBeenCalled();
    expect(saveListSetting.mock.calls[0][1]).toBe(listSetting);
  });

  it("クリップボード貼り付けボタンで文字列をリテラルとして入力し適用する", async () => {
    mockReadClipboard.mockResolvedValue("price (tax)");
    const applyFilter = vi.fn();
    const factory = new ControlFactory({
      applyFilter,
      saveListSetting: vi.fn(),
      openAdvancedSettings: vi.fn(),
    });
    const list = document.createElement("ul");
    list.id = "list-1";
    const listSetting = makeListSetting();
    const controls = await factory.createFilterControls(list, listSetting);
    document.body.appendChild(controls);

    const input = controls.querySelector<HTMLInputElement>(
      'input[name="listil-pattern-input"]'
    )!;
    const paste = controls.querySelector<HTMLButtonElement>(
      '[name="listil-clipboard-paste"]'
    )!;
    expect(paste).toBeTruthy();
    paste.click();
    await vi.waitFor(() => {
      expect(mockReadClipboard).toHaveBeenCalled();
      expect(input.value).toBe("price (tax)");
    });

    expect(listSetting.filterSettingSet.setting1.list[0].useRegex).toBe(false);
    expect(listSetting.filterSettingSet.setting1.list[0].regex?.source).toBe(
      "price \\(tax\\)"
    );
    expect(applyFilter).toHaveBeenCalled();
    controls.remove();
  });

  it("Pick ボタン後の選択で条件欄へ取り込む", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("chrome", {
      storage: {
        local: {
          get: (
            _keys: unknown,
            cb: (items: Record<string, unknown>) => void
          ) => {
            cb({});
          },
          set: (_items: unknown, cb?: () => void) => cb?.(),
          remove: (_keys: unknown, cb?: () => void) => cb?.(),
        },
      },
    });
    const applyFilter = vi.fn();
    const factory = new ControlFactory({
      applyFilter,
      saveListSetting: vi.fn(),
      openAdvancedSettings: vi.fn(),
    });
    const list = document.createElement("ul");
    list.id = "list-1";
    const listSetting = makeListSetting();
    const controls = await factory.createFilterControls(list, listSetting);
    document.body.appendChild(controls);

    const input = controls.querySelector<HTMLInputElement>(
      'input[name="listil-pattern-input"]'
    )!;
    const pick = controls.querySelector<HTMLButtonElement>(
      '[name="listil-selection-pick"]'
    )!;
    pick.click();
    expect(pick.getAttribute("aria-pressed")).toBe("true");
    await vi.runAllTimersAsync();

    vi.spyOn(window, "getSelection").mockReturnValue({
      rangeCount: 1,
      anchorNode: document.body,
      toString: () => " picked ",
    } as unknown as Selection);
    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));

    expect(input.value).toBe("picked");
    expect(pick.getAttribute("aria-pressed")).toBe("false");
    expect(applyFilter).toHaveBeenCalled();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});
