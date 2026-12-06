/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  defaultSetting,
  type FilterSettingInterface,
} from "@/contexts/list-settings/domain/FilterSetting";
import { bindFilterEditorControls } from "./bindFilterEditorControls";
import { filterControlsTemplate } from "./filterControlsTemplate";
import {
  MARKER_TITLE_SUPPORTED,
  MARKER_TITLE_UNSUPPORTED,
} from "./cssHighlightSupport";
import {
  USE_REGEX_TITLE,
  USE_REGEX_TITLE_SPECIAL,
} from "./useRegexButtonCopy";

describe("bindFilterEditorControls", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    // jsdom 既定には Highlight API が無いので、通常ケースは対応環境として差し込む
    Reflect.set(globalThis, "CSS", { highlights: new Map() });
    Reflect.set(globalThis, "Highlight", class {});
  });

  afterEach(() => {
    Reflect.deleteProperty(globalThis, "CSS");
    Reflect.deleteProperty(globalThis, "Highlight");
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
    expect(useRegexBtn.title).toBe(USE_REGEX_TITLE);
    useRegexBtn.click();

    expect(setting.useRegex).toBe(true);
    expect(useRegexBtn.getAttribute("aria-pressed")).toBe("true");
    expect(useRegexBtn.title).toBe(USE_REGEX_TITLE);
    expect(setting.regex?.source).toBe("a.b");
    expect(input.value).toBe("a.b");
    expect(onChange).toHaveBeenCalledTimes(1);
    controls.dispose();
  });

  it("特殊検索入力中は useRegex を無効化し専用 title にする", () => {
    const { input, useRegexBtn, controls } = setup();
    input.value = "*~価格 <= 100";
    input.dispatchEvent(new Event("input"));
    expect(useRegexBtn.disabled).toBe(true);
    expect(useRegexBtn.title).toBe(USE_REGEX_TITLE_SPECIAL);
    controls.dispose();
  });

  it("Marker は Highlight API 対応時に有効", () => {
    const { markerCheckbox, controls } = setup({ marker: true });
    const label = markerCheckbox.closest("label");
    expect(markerCheckbox.disabled).toBe(false);
    expect(markerCheckbox.checked).toBe(true);
    expect(label?.title).toBe(MARKER_TITLE_SUPPORTED);
    controls.dispose();
  });

  it("Marker は Highlight API が無ければ無効化する", () => {
    Reflect.deleteProperty(globalThis, "CSS");
    Reflect.deleteProperty(globalThis, "Highlight");
    const { markerCheckbox, controls } = setup({ marker: true });
    const label = markerCheckbox.closest("label");
    expect(markerCheckbox.disabled).toBe(true);
    expect(markerCheckbox.checked).toBe(false);
    expect(label?.title).toBe(MARKER_TITLE_UNSUPPORTED);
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
