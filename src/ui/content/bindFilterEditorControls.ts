import type { FilterSettingInterface } from "@/contexts/list-settings/domain/FilterSetting";
import { initCheckbox } from "./initCheckbox";
import { parsePatternInput, patternInputValue } from "./parsePatternInput";
import {
  escapeAsRegexLiteral,
  readTrimmedSelection,
} from "./selectionToPatternInput";

export type FilterEditorControls = {
  /** パターン欄と効果チェックの表示を setting に合わせる */
  refresh: (setting: FilterSettingInterface) => void;
};

/**
 * 基本コントロール／Advanced 共通のパターン入力・効果トグル配線。
 */
export function bindFilterEditorControls(
  root: ParentNode,
  options: {
    getSetting: () => FilterSettingInterface;
    onChange: () => void;
  }
): FilterEditorControls {
  const { getSetting, onChange } = options;
  const setting = getSetting();

  const input = root.querySelector<HTMLInputElement>(
    'input[name="listil-pattern-input"]'
  )!;
  input.value = patternInputValue(setting);

  const useRegexBtn = root.querySelector<HTMLButtonElement>(
    '[name="listil-use-regex"]'
  )!;
  const syncUseRegexBtn = (useRegex: boolean) => {
    useRegexBtn.setAttribute("aria-pressed", useRegex ? "true" : "false");
    useRegexBtn.classList.toggle("is-active", useRegex);
  };
  syncUseRegexBtn(setting.useRegex);

  const errorMessage = root.querySelector<HTMLSpanElement>(
    '[data-name="listil-pattern-error"]'
  )!;
  errorMessage.style.display = "none";

  const commitPatternInput = () => {
    const target = getSetting();
    const parsed = parsePatternInput(input.value, {
      useRegex: target.useRegex,
    });
    if (!parsed.ok) {
      input.style.borderColor = "red";
      errorMessage.style.display = "inline";
      return;
    }
    target.pattern = input.value;
    target.regex = parsed.regex;
    target.criterion = parsed.criterion;
    input.style.borderColor = "";
    errorMessage.style.display = "none";
    onChange();
  };

  input.addEventListener("change", (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    commitPatternInput();
  });

  useRegexBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    const target = getSetting();
    target.useRegex = !target.useRegex;
    syncUseRegexBtn(target.useRegex);
    commitPatternInput();
  });

  const selectionPaste = root.querySelector<HTMLButtonElement>(
    '[name="listil-selection-paste"]'
  )!;
  selectionPaste.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    const selected = readTrimmedSelection();
    if (selected == null) {
      return;
    }
    const target = getSetting();
    input.value = target.useRegex
      ? escapeAsRegexLiteral(selected)
      : selected;
    commitPatternInput();
  });

  const invertBox = root.querySelector<HTMLInputElement>(
    'input[name="invert-matching"]'
  )!;
  invertBox.checked = setting.invertMatch ?? false;
  invertBox.addEventListener("change", (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    getSetting().invertMatch = invertBox.checked;
    onChange();
  });

  const markerBox = root.querySelector<HTMLInputElement>(
    'input[name="marker"]'
  )!;
  initCheckbox(markerBox, setting.marker, (checked) => {
    getSetting().marker = checked;
    onChange();
  });

  const highlightBox = root.querySelector<HTMLInputElement>(
    'input[name="highlight"]'
  )!;
  initCheckbox(highlightBox, setting.highlight, (checked) => {
    getSetting().highlight = checked;
    onChange();
  });

  const grayOutBox = root.querySelector<HTMLInputElement>(
    'input[name="grayout-others"]'
  )!;
  initCheckbox(grayOutBox, setting.grayOut, (checked) => {
    getSetting().grayOut = checked;
    onChange();
  });

  const narrowBox = root.querySelector<HTMLInputElement>(
    'input[name="narrow-others"]'
  )!;
  initCheckbox(narrowBox, setting.narrow, (checked) => {
    getSetting().narrow = checked;
    onChange();
  });

  const hideBox = root.querySelector<HTMLInputElement>(
    'input[name="hide-others"]'
  )!;
  initCheckbox(hideBox, setting.hide, (checked) => {
    getSetting().hide = checked;
    onChange();
  });

  return {
    refresh(next) {
      input.value = patternInputValue(next);
      syncUseRegexBtn(next.useRegex);
      input.style.borderColor = "";
      errorMessage.style.display = "none";
      invertBox.checked = next.invertMatch ?? false;
      markerBox.checked = next.marker;
      highlightBox.checked = next.highlight;
      grayOutBox.checked = next.grayOut;
      narrowBox.checked = next.narrow;
      hideBox.checked = next.hide;
    },
  };
}
