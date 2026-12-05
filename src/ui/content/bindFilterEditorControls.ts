import { GlobalSettingManager } from "@/contexts/global-settings/infrastructure/GlobalSettingRepository";
import type { FilterSettingInterface } from "@/contexts/list-settings/domain/FilterSetting";
import { initCheckbox } from "./initCheckbox";
import {
  isSpecialQueryInput,
  parsePatternInput,
  patternInputValue,
} from "./parsePatternInput";
import {
  buildHintCriterion,
  canStartHintPick,
  cancelCriterionHintPick,
  startCriterionHintPick,
  type CriterionHintPickSession,
} from "./criterionHintPick";
import {
  cancelSelectionPickMode,
  startSelectionPickMode,
  type SelectionPickSession,
} from "./selectionPickMode";
import * as selectionToPatternInput from "./selectionToPatternInput";

const globalSettingManager = new GlobalSettingManager();

export type FilterEditorControls = {
  /** パターン欄と効果チェックの表示を setting に合わせる */
  refresh: (setting: FilterSettingInterface) => void;
  /** pick モード解除など */
  dispose: () => void;
};

/**
 * 基本コントロール／Advanced 共通のパターン入力・効果トグル配線。
 */
export function bindFilterEditorControls(
  root: ParentNode,
  options: {
    getSetting: () => FilterSettingInterface;
    onChange: () => void;
    targetList?: HTMLElement;
  }
): FilterEditorControls {
  const { getSetting, onChange, targetList } = options;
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
    syncInputDependents();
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

  const applySelectedText = (selected: string) => {
    const target = getSetting();
    input.value = target.useRegex
      ? selectionToPatternInput.escapeAsRegexLiteral(selected)
      : selected;
    commitPatternInput();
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

  const selectionPick = root.querySelector<HTMLButtonElement>(
    '[name="listil-selection-pick"]'
  )!;
  let pickSession: SelectionPickSession | null = null;
  let pickStarting = false;
  const syncPickBtn = (active: boolean) => {
    selectionPick.setAttribute("aria-pressed", active ? "true" : "false");
    selectionPick.classList.toggle("is-active", active);
  };
  selectionPick.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (pickSession) {
      pickSession.cancel();
      pickSession = null;
      syncPickBtn(false);
      return;
    }
    cancelCriterionHintPick();
    hintSession = null;
    syncHintBtn(false);
    if (pickStarting) {
      return;
    }
    pickStarting = true;
    syncPickBtn(true);
    void (async () => {
      try {
        const global = await globalSettingManager.load();
        if (!selectionPick.classList.contains("is-active")) {
          return;
        }
        pickSession = startSelectionPickMode({
          armButton: selectionPick,
          enableClickWord: global.pickClickWord === true,
          onPicked: (text) => {
            pickSession = null;
            syncPickBtn(false);
            if (!input.isConnected) {
              return;
            }
            applySelectedText(text);
          },
          onCancel: () => {
            pickSession = null;
            syncPickBtn(false);
          },
        });
      } finally {
        pickStarting = false;
      }
    })();
  });

  // `*~` ボタン: 押したあと、次にクリックした語を列・項目のヒントにする
  const hintPick = root.querySelector<HTMLButtonElement>(
    '[name="listil-criterion-hint-pick"]'
  );
  let hintSession: CriterionHintPickSession | null = null;
  const syncHintBtn = (active: boolean) => {
    if (!hintPick) {
      return;
    }
    hintPick.setAttribute("aria-pressed", active ? "true" : "false");
    hintPick.classList.toggle("is-active", active);
  };
  // 入力欄の内容に応じた表示: 特殊検索中は .* と *~ を無効化（空欄でも *~ は仮値で開始可）
  const useRegexTitle = useRegexBtn.title;
  const syncInputDependents = () => {
    const special = isSpecialQueryInput(input.value);
    useRegexBtn.disabled = special;
    useRegexBtn.title = special
      ? "Regex is ignored in special queries (*~ / *@)"
      : useRegexTitle;
    if (!hintPick) {
      return;
    }
    const available = canStartHintPick(input.value);
    hintPick.disabled = !available;
    if (!available && hintSession) {
      hintSession.cancel();
    }
  };
  syncInputDependents();
  input.addEventListener("input", () => syncInputDependents());
  hintPick?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (hintSession) {
      hintSession.cancel();
      return;
    }
    cancelSelectionPickMode();
    pickSession = null;
    syncPickBtn(false);
    syncHintBtn(true);
    hintSession = startCriterionHintPick({
      targetList,
      onPicked: (word) => {
        hintSession = null;
        syncHintBtn(false);
        if (!input.isConnected) {
          return;
        }
        input.value = buildHintCriterion(word, input.value, {
          useRegex: getSetting().useRegex,
        });
        syncInputDependents();
        commitPatternInput();
        input.focus();
      },
      onCancel: () => {
        hintSession = null;
        syncHintBtn(false);
      },
    });
  });

  const clipboardPaste = root.querySelector<HTMLButtonElement>(
    '[name="listil-clipboard-paste"]'
  )!;
  clipboardPaste.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    cancelSelectionPickMode();
    pickSession = null;
    syncPickBtn(false);
    cancelCriterionHintPick();
    hintSession = null;
    syncHintBtn(false);
    void (async () => {
      const text = await selectionToPatternInput.readTrimmedClipboardText();
      if (text == null || !input.isConnected) {
        return;
      }
      applySelectedText(text);
    })();
  });

  const invertBtn = root.querySelector<HTMLButtonElement>(
    '[name="listil-invert-match"]'
  )!;
  const syncInvertBtn = (invertMatch: boolean) => {
    invertBtn.setAttribute("aria-pressed", invertMatch ? "true" : "false");
    invertBtn.classList.toggle("is-active", invertMatch);
  };
  syncInvertBtn(setting.invertMatch ?? false);
  invertBtn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    const target = getSetting();
    target.invertMatch = !target.invertMatch;
    syncInvertBtn(target.invertMatch);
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
      syncInputDependents();
      syncUseRegexBtn(next.useRegex);
      input.style.borderColor = "";
      errorMessage.style.display = "none";
      syncInvertBtn(next.invertMatch ?? false);
      markerBox.checked = next.marker;
      highlightBox.checked = next.highlight;
      grayOutBox.checked = next.grayOut;
      narrowBox.checked = next.narrow;
      hideBox.checked = next.hide;
    },
    dispose() {
      pickSession?.cancel();
      pickSession = null;
      syncPickBtn(false);
      hintSession?.cancel();
      hintSession = null;
      syncHintBtn(false);
    },
  };
}
