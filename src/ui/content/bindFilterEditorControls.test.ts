/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  defaultSetting,
  type FilterSettingInterface,
} from "@/contexts/list-settings/domain/FilterSetting";
import { bindFilterEditorControls } from "./bindFilterEditorControls";
import { filterControlsTemplate } from "./filterControlsTemplate";

describe("bindFilterEditorControls", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  function setup(initial?: Partial<FilterSettingInterface>) {
    const setting: FilterSettingInterface = {
      ...defaultSetting,
      ...initial,
    };
    const root = filterControlsTemplate();
    document.body.appendChild(root);
    const onChange = vi.fn();
    const controls = bindFilterEditorControls(root, {
      getSetting: () => setting,
      onChange,
    });
    const input = root.querySelector<HTMLInputElement>(
      'input[name="listil-pattern-input"]'
    )!;
    const useRegexBtn = root.querySelector<HTMLButtonElement>(
      '[name="listil-use-regex"]'
    )!;
    const errorEl = root.querySelector<HTMLSpanElement>(
      '[data-name="listil-pattern-error"]'
    )!;
    const markerCheckbox = root.querySelector<HTMLInputElement>(
      'input[name="marker"]'
    )!;
    return {
      setting,
      root,
      onChange,
      controls,
      input,
      useRegexBtn,
      errorEl,
      markerCheckbox,
    };
  }

  it("初期表示でパターンと useRegex ボタン状態を設定に同期する", () => {
    const { input, useRegexBtn, errorEl, controls } = setup({
      pattern: "apple",
      useRegex: true,
    });
    expect(input.value).toBe("apple");
    expect(useRegexBtn.getAttribute("aria-pressed")).toBe("true");
    expect(useRegexBtn.classList.contains("is-active")).toBe(true);
    expect(errorEl.style.display).toBe("none");
    controls.dispose();
  });

  it("有効なパターン入力の change で設定を更新して onChange を呼ぶ", () => {
    const { setting, input, onChange, controls } = setup();
    input.value = "banana";
    input.dispatchEvent(new Event("change"));

    expect(setting.pattern).toBe("banana");
    expect(setting.regex).toBeInstanceOf(RegExp);
    expect(setting.criterion).toBe("");
    expect(onChange).toHaveBeenCalledTimes(1);
    controls.dispose();
  });

  it("不正な正規表現入力時は前回設定を保持しエラー表示のみ行う", () => {
    const { setting, input, errorEl, onChange, controls } = setup({
      pattern: "apple",
      regex: /apple/i,
      useRegex: true,
    });
    input.value = "(";
    input.dispatchEvent(new Event("change"));

    expect(setting.pattern).toBe("apple");
    expect(setting.regex?.source).toBe("apple");
    expect(input.style.borderColor).toBe("red");
    expect(errorEl.style.display).toBe("inline");
    expect(onChange).not.toHaveBeenCalled();
    controls.dispose();
  });

  it("useRegex ボタンクリックでフラグを反転し再パースする", () => {
    const { setting, input, useRegexBtn, onChange, controls } = setup({
      pattern: "a.b",
      useRegex: false,
    });
    useRegexBtn.click();

    expect(setting.useRegex).toBe(true);
    expect(useRegexBtn.getAttribute("aria-pressed")).toBe("true");
    expect(setting.regex?.source).toBe("a.b");
    expect(input.value).toBe("a.b");
    expect(onChange).toHaveBeenCalledTimes(1);
    controls.dispose();
  });

  it("効果チェックボックス変更で設定を更新して onChange を呼ぶ", () => {
    const { setting, markerCheckbox, onChange, controls } = setup({
      marker: false,
    });
    markerCheckbox.checked = true;
    markerCheckbox.dispatchEvent(new Event("change"));

    expect(setting.marker).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(1);
    controls.dispose();
  });

  it("refresh で外部からの設定変更を入力欄・エラー表示に反映する", () => {
    const { input, errorEl, controls } = setup({
      pattern: "first",
      useRegex: true,
    });
    input.value = "(";
    input.dispatchEvent(new Event("change"));
    expect(errorEl.style.display).toBe("inline");

    controls.refresh({
      ...defaultSetting,
      pattern: "second",
      useRegex: false,
    });

    expect(input.value).toBe("second");
    expect(input.style.borderColor).toBe("");
    expect(errorEl.style.display).toBe("none");
    controls.dispose();
  });
});
