import { Logger } from "@/shared/infrastructure/logging/Logger";
import { ListFilter } from "@/contexts/filtering/application/ApplyFilter";
import { createListSettingStorageKey } from "@/contexts/list-settings/application/CreateStorageKey";
import type {
  FilterSettingInterface,
  FilterSettingList,
  ListSettingInterface,
} from "@/contexts/list-settings/domain/FilterSetting";
import { ListSettingRepository } from "@/contexts/list-settings/infrastructure/ListSettingRepository";
import { AdvancedSettingsModal } from "./AdvancedSettingsModal";
import {
  filterControlsTemplate,
  rebuildSettingSelect,
} from "./filterControlsTemplate";
import { initCheckbox } from "./initCheckbox";
import { bindPatternCriteriaHelp } from "./patternCriteriaHelp";
import { parsePatternInput } from "./parsePatternInput";
import {
  escapeAsRegexLiteral,
  readTrimmedSelection,
} from "./selectionToPatternInput";

export type ApplyFilterFn = (
  list: HTMLElement,
  settingList: FilterSettingList
) => void;

export type SaveListSettingFn = (
  listId: string,
  listSetting: ListSettingInterface<FilterSettingInterface>
) => void | Promise<void>;

export type OpenAdvancedSettingsFn = (
  listSetting: ListSettingInterface<FilterSettingInterface>,
  currentKey: string,
  onchange: (
    settingList: FilterSettingList,
    currentKey: string
  ) => void
) => void;

export type ControlFactoryDeps = {
  applyFilter?: ApplyFilterFn;
  saveListSetting?: SaveListSettingFn;
  openAdvancedSettings?: OpenAdvancedSettingsFn;
  /** 設定セレクトや Advanced でアクティブキーが変わったとき */
  onActiveKeyChange?: (key: string) => void;
};

const defaultApplyFilter: ApplyFilterFn = (list, settingList) => {
  new ListFilter(list, settingList).apply();
};

const defaultSaveListSetting: SaveListSettingFn = async (
  listId,
  listSetting
) => {
  const key = await createListSettingStorageKey(listId);
  new ListSettingRepository().save(key, listSetting);
};

const defaultOpenAdvancedSettings: OpenAdvancedSettingsFn = (
  listSetting,
  currentKey,
  onchange
) => {
  new AdvancedSettingsModal(listSetting, currentKey, onchange).open();
};

export class ControlFactory {
  private applyFilter: ApplyFilterFn;
  private saveListSetting: SaveListSettingFn;
  private openAdvancedSettings: OpenAdvancedSettingsFn;
  private onActiveKeyChange?: (key: string) => void;

  /** @deprecated prefer initCheckbox from ./initCheckbox */
  public initCheckbox = initCheckbox;

  constructor(deps: ControlFactoryDeps = {}) {
    this.applyFilter = deps.applyFilter ?? defaultApplyFilter;
    this.saveListSetting = deps.saveListSetting ?? defaultSaveListSetting;
    this.openAdvancedSettings =
      deps.openAdvancedSettings ?? defaultOpenAdvancedSettings;
    this.onActiveKeyChange = deps.onActiveKeyChange;
  }

  /**
   * コントロール UI 作成
   *
   * @param list
   * @param settingList
   */
  public async createFilterControls(
    list: HTMLElement,
    listSetting: ListSettingInterface<FilterSettingInterface>
  ): Promise<HTMLElement> {
    let currentKey = "setting1";
    // [x] TODO : settingとsettingListの2つあるのは冗長なので整理する
    if (listSetting.filterSettingSet[currentKey].list.length <= 0) {
      throw new Error("Violation. The settingList is Empty.");
    }
    const setting = listSetting.filterSettingSet[currentKey].list[0];

    const wrapper = filterControlsTemplate();
    bindPatternCriteriaHelp(wrapper);

    // [ ] TODO criterionも対象にする
    // 正規表現入力
    const input = wrapper.querySelector<HTMLInputElement>(
      'input[name="listil-pattern-input"]'
    )!;
    input.value = setting.regex?.source ?? setting.criterion;

    // エラーメッセージ表示用
    const errorMessage = wrapper.querySelector<HTMLSpanElement>(
      '[data-name="listil-pattern-error"]'
    )!;
    errorMessage.style.display = "none"; // 初期状態は非表示

    const commitPatternInput = () => {
      const parsed = parsePatternInput(input.value);
      if (!parsed.ok) {
        input.style.borderColor = "red";
        errorMessage.style.display = "inline";
        return;
      }
      currentFirstSetting().regex = parsed.regex;
      currentFirstSetting().criterion = parsed.criterion;
      input.style.borderColor = "";
      errorMessage.style.display = "none";
      this.applyFilter(list, currentSetting());
    };

    input.addEventListener("change", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      commitPatternInput();
    });

    const selectionPaste = wrapper.querySelector<HTMLButtonElement>(
      '[name="listil-selection-paste"]'
    )!;
    // クリックでフォーカス移ると選択が消えるため、pointerdown で選択を保持して取り込む
    selectionPaste.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      const selected = readTrimmedSelection();
      if (selected == null) {
        return;
      }
      // 基本欄は正規表現解釈のため、選択文字はリテラルとして入れる
      input.value = escapeAsRegexLiteral(selected);
      commitPatternInput();
    });

    // マッチモードラジオボタン群
    const invertBox = wrapper.querySelector<HTMLInputElement>(
      'input[name="invert-matching"]'
    )!;
    invertBox.checked = setting.invertMatch;
    invertBox.addEventListener("change", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      currentFirstSetting().invertMatch = invertBox.checked;
      this.applyFilter(list, currentSetting());
    });

    const saveButton = wrapper.querySelector<HTMLButtonElement>(
      '[name="listil-save-button"]'
    )!;
    saveButton.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      await this.saveListSetting(list.id, listSetting);
    });

    const settingSelect = wrapper.querySelector<HTMLSelectElement>(
      '[name="listil-setting-select"]'
    )!;
    rebuildSettingSelect(
      settingSelect,
      listSetting.filterSettingSet,
      currentKey
    );
    settingSelect.addEventListener("change", () => {
      currentKey = settingSelect.value;
      this.onActiveKeyChange?.(currentKey);
      const newSetting = listSetting.filterSettingSet[currentKey];
      Logger.debug(currentKey, newSetting);
      this.applyFilter(list, newSetting);
      refreshBasicControls(newSetting.list[0], currentKey);
    });
    const currentSetting = () => {
      return listSetting.filterSettingSet[settingSelect.value];
    };
    const currentFirstSetting = () => {
      return currentSetting().list[0];
    };

    // 他のチェックボックスはそのまま
    const markerBox = wrapper.querySelector<HTMLInputElement>(
      'input[name="marker"]'
    )!;
    initCheckbox(markerBox, setting.marker, (state) => {
      currentFirstSetting().marker = state;
      this.applyFilter(list, currentSetting());
    });

    const highlightBox = wrapper.querySelector<HTMLInputElement>(
      'input[name="highlight"]'
    )!;
    initCheckbox(highlightBox, setting.highlight, (state) => {
      currentFirstSetting().highlight = state;
      this.applyFilter(list, currentSetting());
    });

    const grayOutBox = wrapper.querySelector<HTMLInputElement>(
      'input[name="grayout-others"]'
    )!;
    initCheckbox(grayOutBox, setting.grayOut, (state) => {
      currentFirstSetting().grayOut = state;
      this.applyFilter(list, currentSetting());
    });

    const narrowBox = wrapper.querySelector<HTMLInputElement>(
      'input[name="narrow-others"]'
    )!;
    initCheckbox(narrowBox, setting.narrow, (state) => {
      currentFirstSetting().narrow = state;
      this.applyFilter(list, currentSetting());
    });

    const hideBox = wrapper.querySelector<HTMLInputElement>(
      'input[name="hide-others"]'
    )!;
    initCheckbox(hideBox, setting.hide, (state) => {
      currentFirstSetting().hide = state;
      this.applyFilter(list, currentSetting());
    });

    const advancedBtn = wrapper.querySelector(
      '[name="listil-advanced-button"]'
    )!;
    advancedBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      this.openAdvancedSettings(
        listSetting,
        currentKey,
        (newSettingList, newCurrentKey) => {
          currentKey = newCurrentKey;
          this.onActiveKeyChange?.(currentKey);
          this.applyFilter(list, newSettingList);
          if (newSettingList.list.length <= 0) {
            throw new Error("Violation. The settingList is Empty.");
          }
          // 基本コントロールの状態を更新
          refreshBasicControls(newSettingList.list[0], newCurrentKey);
        }
      );
    });

    return wrapper;

    /**
     * 基本コントロール群の表示をリフレッシュ
     */
    function refreshBasicControls(
      firstSetting: FilterSettingInterface,
      newCurrentKey: string
    ) {
      // [x] TODO criterionも対象にする
      input.value = firstSetting.regex?.source ?? firstSetting.criterion;
      rebuildSettingSelect(
        settingSelect,
        listSetting.filterSettingSet,
        newCurrentKey
      );
      invertBox.checked = firstSetting.invertMatch;
      markerBox.checked = firstSetting.marker;
      highlightBox.checked = firstSetting.highlight;
      grayOutBox.checked = firstSetting.grayOut;
      narrowBox.checked = firstSetting.narrow;
      hideBox.checked = firstSetting.hide;
    }
  }
}
