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
  buildHintValuesCriterion,
  cancelCriterionHintPick,
  startCriterionHintPick,
  type CriterionHintPickSession,
  type HintValueOperator,
} from "./criterionHintPick";
import {
  hintValueNoticeMessage,
  openHintValueMenu,
  type HintValueMenuSession,
} from "./criterionHintValueMenu";
import {
  buildSelectorCriterion,
  buildSelectorValuesCriterion,
  cancelCriterionSelectorPick,
  startCriterionSelectorPick,
  type CriterionSelectorPickSession,
  type ResolvedSelectorPick,
} from "./criterionSelectorPick";
import {
  cancelSelectionPickMode,
  startSelectionPickMode,
  type SelectionPickSession,
} from "./selectionPickMode";
import * as selectionToPatternInput from "./selectionToPatternInput";
import {
  MARKER_TITLE_SUPPORTED,
  MARKER_TITLE_UNSUPPORTED,
  supportsCssHighlightApi,
} from "./cssHighlightSupport";
import {
  USE_REGEX_ARIA_LABEL,
  USE_REGEX_TITLE,
  USE_REGEX_TITLE_SPECIAL,
} from "./useRegexButtonCopy";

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
    if (!useRegexBtn.disabled) {
      useRegexBtn.title = USE_REGEX_TITLE;
      useRegexBtn.setAttribute("aria-label", USE_REGEX_ARIA_LABEL);
    }
  };
  syncUseRegexBtn(setting.useRegex);

  const errorMessage = root.querySelector<HTMLSpanElement>(
    '[data-name="listil-pattern-error"]'
  )!;
  errorMessage.style.display = "none";
  const hintValueNotice = root.querySelector<HTMLSpanElement>(
    '[data-name="listil-hint-value-notice"]'
  );
  const clearHintValueNotice = () => {
    if (!hintValueNotice) {
      return;
    }
    hintValueNotice.textContent = "";
    hintValueNotice.style.display = "none";
  };
  const showHintValueNoticeInline = (message: string) => {
    if (!hintValueNotice) {
      return;
    }
    hintValueNotice.textContent = message;
    hintValueNotice.style.display = "block";
  };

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
    // stop* / closePickMenu は後方定義。クリック時には初期化済み
    stopHintSession();
    stopSelectorSession();
    closePickMenu();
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

  // `*~` / `*@` スプリット: 主=*~（Label）、▾=メニュー（Selector *@ のみ）
  const hintPick = root.querySelector<HTMLButtonElement>(
    '[name="listil-criterion-hint-pick"]'
  );
  const pickMenuToggle = root.querySelector<HTMLButtonElement>(
    '[name="listil-criterion-pick-menu"]'
  );
  const pickMenu = root.querySelector<HTMLElement>(
    ".listil-criterion-pick-menu"
  );
  const pickMenuSelector = root.querySelector<HTMLButtonElement>(
    '[name="listil-criterion-pick-selector"]'
  );
  let hintSession: CriterionHintPickSession | null = null;
  let hintValueMenu: HintValueMenuSession | null = null;
  let selectorSession: CriterionSelectorPickSession | null = null;
  let pickMenuOpen = false;
  const syncHintBtn = (active: boolean) => {
    if (!hintPick) {
      return;
    }
    hintPick.setAttribute("aria-pressed", active ? "true" : "false");
    hintPick.classList.toggle("is-active", active);
  };
  const syncSelectorActive = (active: boolean) => {
    if (!pickMenuToggle) {
      return;
    }
    pickMenuToggle.classList.toggle("is-active", active || pickMenuOpen);
  };
  const setPickMenuOpen = (open: boolean) => {
    pickMenuOpen = open;
    if (pickMenu) {
      pickMenu.hidden = !open;
    }
    if (pickMenuToggle) {
      pickMenuToggle.setAttribute("aria-expanded", open ? "true" : "false");
      pickMenuToggle.classList.toggle(
        "is-active",
        open || !!selectorSession
      );
    }
  };
  const closePickMenu = () => setPickMenuOpen(false);
  const stopHintValueMenu = () => {
    if (!hintValueMenu) {
      return;
    }
    const menu = hintValueMenu;
    hintValueMenu = null;
    menu.dispose();
  };
  const stopHintSession = () => {
    cancelCriterionHintPick();
    hintSession = null;
    stopHintValueMenu();
    syncHintBtn(false);
  };
  const stopSelectorSession = () => {
    cancelCriterionSelectorPick();
    selectorSession = null;
    syncSelectorActive(false);
  };
  const commitHintCriterion = (hint: string, keyword: string) => {
    if (!input.isConnected) {
      return;
    }
    input.value = buildHintCriterion(hint, keyword, {
      useRegex: getSetting().useRegex,
    });
    syncInputDependents();
    commitPatternInput();
    input.focus();
  };
  const commitHintValues = (
    hint: string,
    values: string[],
    operator: HintValueOperator
  ) => {
    if (!input.isConnected) {
      return;
    }
    input.value = buildHintValuesCriterion(hint, values, {
      useRegex: getSetting().useRegex,
      operator,
    });
    syncInputDependents();
    commitPatternInput();
    input.focus();
  };
  const beginHintPick = () => {
    closePickMenu();
    if (hintSession || hintValueMenu) {
      stopHintSession();
      return;
    }
    cancelSelectionPickMode();
    pickSession = null;
    syncPickBtn(false);
    stopSelectorSession();
    syncHintBtn(true);
    hintSession = startCriterionHintPick({
      targetList,
      onPicked: (result) => {
        hintSession = null;
        syncHintBtn(false);
        if (!input.isConnected) {
          return;
        }
        if (result.kind === "word") {
          clearHintValueNotice();
          commitHintCriterion(result.text, input.value);
          return;
        }
        const { status, values } = result.collected;
        if (status === "empty" || status === "timedOut" || values.length === 0) {
          commitHintCriterion(result.headerText, input.value);
          const notice = hintValueNoticeMessage(status);
          if (notice) {
            showHintValueNoticeInline(notice);
          }
          return;
        }
        clearHintValueNotice();
        hintValueMenu = openHintValueMenu({
          values,
          clientX: result.clientX,
          clientY: result.clientY,
          notice: hintValueNoticeMessage(status),
          onConfirm: (picked, operator) => {
            hintValueMenu = null;
            clearHintValueNotice();
            commitHintValues(result.headerText, picked, operator);
          },
          onCancel: () => {
            hintValueMenu = null;
            commitHintCriterion(result.headerText, input.value);
          },
        });
      },
      onCancel: () => {
        hintSession = null;
        syncHintBtn(false);
      },
    });
  };
  const commitSelectorScaffold = (resolved: ResolvedSelectorPick) => {
    if (!input.isConnected) {
      return;
    }
    input.value = buildSelectorCriterion(resolved, input.value, {
      useRegex: getSetting().useRegex,
    });
    syncInputDependents();
    commitPatternInput();
    input.focus();
  };
  const commitSelectorValues = (
    resolved: ResolvedSelectorPick,
    values: string[],
    operator: HintValueOperator
  ) => {
    if (!input.isConnected) {
      return;
    }
    input.value = buildSelectorValuesCriterion(resolved, values, {
      useRegex: getSetting().useRegex,
      operator,
    });
    syncInputDependents();
    commitPatternInput();
    input.focus();
  };
  const beginSelectorPick = () => {
    closePickMenu();
    if (selectorSession || hintValueMenu) {
      stopSelectorSession();
      stopHintValueMenu();
      return;
    }
    cancelSelectionPickMode();
    pickSession = null;
    syncPickBtn(false);
    stopHintSession();
    syncSelectorActive(true);
    selectorSession = startCriterionSelectorPick({
      targetList,
      onPicked: (result) => {
        selectorSession = null;
        syncSelectorActive(false);
        if (!input.isConnected) {
          return;
        }
        const { status, values } = result.collected;
        if (status === "empty" || status === "timedOut" || values.length === 0) {
          commitSelectorScaffold(result.resolved);
          const notice = hintValueNoticeMessage(status);
          if (notice) {
            showHintValueNoticeInline(notice);
          }
          return;
        }
        clearHintValueNotice();
        hintValueMenu = openHintValueMenu({
          values,
          clientX: result.clientX,
          clientY: result.clientY,
          notice: hintValueNoticeMessage(status),
          onConfirm: (picked, operator) => {
            hintValueMenu = null;
            clearHintValueNotice();
            commitSelectorValues(result.resolved, picked, operator);
          },
          onCancel: () => {
            hintValueMenu = null;
            commitSelectorScaffold(result.resolved);
          },
        });
      },
      onCancel: () => {
        selectorSession = null;
        syncSelectorActive(false);
      },
    });
  };
  // 特殊検索中は .* のみ無効（*~ / *@ ピックは上書きで常時可）
  const syncInputDependents = () => {
    const special = isSpecialQueryInput(input.value);
    useRegexBtn.disabled = special;
    if (special) {
      useRegexBtn.title = USE_REGEX_TITLE_SPECIAL;
      useRegexBtn.setAttribute("aria-label", USE_REGEX_TITLE_SPECIAL);
    } else {
      useRegexBtn.title = USE_REGEX_TITLE;
      useRegexBtn.setAttribute("aria-label", USE_REGEX_ARIA_LABEL);
    }
  };
  syncInputDependents();
  input.addEventListener("input", () => {
    clearHintValueNotice();
    syncInputDependents();
  });
  hintPick?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    beginHintPick();
  });
  pickMenuToggle?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (selectorSession) {
      stopSelectorSession();
      closePickMenu();
      return;
    }
    setPickMenuOpen(!pickMenuOpen);
  });
  pickMenuSelector?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    beginSelectorPick();
  });
  const onDocPointerDownForPickMenu = (e: PointerEvent) => {
    if (!pickMenuOpen) {
      return;
    }
    const t = e.target;
    if (
      t instanceof Node &&
      (pickMenu?.contains(t) || pickMenuToggle?.contains(t))
    ) {
      return;
    }
    closePickMenu();
  };
  document.addEventListener("pointerdown", onDocPointerDownForPickMenu, true);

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
  const markerLabel = markerBox.closest("label");
  const markerHighlightOk = supportsCssHighlightApi();
  const syncMarkerAvailability = (nextMarker: boolean) => {
    markerBox.disabled = !markerHighlightOk;
    if (markerLabel instanceof HTMLElement) {
      markerLabel.title = markerHighlightOk
        ? MARKER_TITLE_SUPPORTED
        : MARKER_TITLE_UNSUPPORTED;
    }
    // 非対応時は操作不能なので、見た目もオフに固定（保存値は触らない）
    markerBox.checked = markerHighlightOk ? nextMarker : false;
  };
  initCheckbox(markerBox, setting.marker, (checked) => {
    if (!markerHighlightOk) {
      markerBox.checked = false;
      return;
    }
    getSetting().marker = checked;
    onChange();
  });
  // initCheckbox のあとで無効化／見た目を上書き
  syncMarkerAvailability(setting.marker);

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
      syncMarkerAvailability(next.marker);
      highlightBox.checked = next.highlight;
      grayOutBox.checked = next.grayOut;
      narrowBox.checked = next.narrow;
      hideBox.checked = next.hide;
    },
    dispose() {
      document.removeEventListener(
        "pointerdown",
        onDocPointerDownForPickMenu,
        true
      );
      closePickMenu();
      pickSession?.cancel();
      pickSession = null;
      syncPickBtn(false);
      stopHintSession();
      stopSelectorSession();
    },
  };
}
