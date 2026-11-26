import { createElementByHtml } from "@/Dom/createElementByHtml";
import { ListFilter } from "@/contexts/filtering/application/ApplyFilter";
import { createListSettingStorageKey } from "@/contexts/list-settings/application/CreateStorageKey";
import type {
  FilterSettingInterface,
  ListSettingInterface,
} from "@/contexts/list-settings/domain/FilterSetting";
import { ListSettingRepository } from "@/contexts/list-settings/infrastructure/ListSettingRepository";
import { AdvancedSettingsModal } from "./AdvancedSettingsModal";

export class ControlFactory {
  /**
   * チェックボックス初期化
   */
  public initCheckbox(
    checkbox: HTMLInputElement,
    checked: boolean,
    onChange: (checked: boolean) => void
  ): void {
    checkbox.checked = checked;
    checkbox.addEventListener("change", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      onChange(checkbox.checked);
    });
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

    const wrapper = createElementByHtml(/*html*/ `
      <div class="listil-controls">
        <fieldset class="listil-fieldset">
          <div class="listil-top-row">
            <input name="listil-pattern-input"
              form="not-exists"
              placeholder="Enter search criteria..."
              class="listil-regex-input"
              style="margin-right: 10px;">
            <span data-name="listil-pattern-error"
              class="listil-validation-error" style="display: none;">
                Invalid regular expression.
            </span>
            <label style="margin-right:8px;">
              <input type="checkbox" name="invert-matching"
                form="not-exists"
                class="listil-checkbox"
                style="margin-right:4px;">
              invert matching
            </label>
            <button type="button" name="listil-save-button"
              form="not-exists"
              style="margin-left:10px;">
              Save
            </button>
            <select name="listil-setting-select" form="not-exists"></select>
          </div>
          <label style="margin-right:8px;">
            <input type="checkbox" name="marker"
              form="not-exists"
              class="listil-checkbox"
              style="margin-right:4px;">
            Marker
          </label>
          <label style="margin-right:8px;">
            <input type="checkbox" name="highlight"
              form="not-exists"
              class="listil-checkbox"
              style="margin-right:4px;">
            Highlight
          </label>
          <label style="margin-right:8px;">
            <input type="checkbox" name="grayout-others"
              form="not-exists"
              class="listil-checkbox"
              style="margin-right:4px;">
            GrayOut others
          </label>
          <label style="margin-right:8px;">
            <input type="checkbox" name="narrow-others"
              form="not-exists"
              class="listil-checkbox"
              style="margin-right:4px;">
            Narrow others
          </label>
          <label style="margin-right:8px;">
            <input type="checkbox" name="hide-others"
              form="not-exists"
              class="listil-checkbox"
              style="margin-right:4px;">
            Hide others
          </label>
        </fieldset>
        <button type="button" name="listil-advanced-button"
          form="not-exists"
          style="margin-left:10px;">
          Advanced
        </button>
      </div>
    `);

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

    input.addEventListener("change", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      const str = input.value.trim();
      if (str === "") {
        currentFirstSetting().regex = null;
        currentFirstSetting().criterion = "";
        input.style.borderColor = ""; // 通常の枠に戻す
        errorMessage.style.display = "none";
        new ListFilter(list, currentSetting()).apply();
        return;
      }

      if (str.charAt(0) === "*") {
        currentFirstSetting().regex = null;
        currentFirstSetting().criterion = str;
        // 正常な場合：装飾をリセット
        input.style.borderColor = "";
        errorMessage.style.display = "none";
        new ListFilter(list, currentSetting()).apply();
        return;
      }
      try {
        currentFirstSetting().regex = new RegExp(str, "i");
        currentFirstSetting().criterion = "";
        // 正常な場合：装飾をリセット
        input.style.borderColor = "";
        errorMessage.style.display = "none";
        new ListFilter(list, currentSetting()).apply();
        return;
      } catch (err) {
        // エラーの場合：赤枠＋エラーメッセージ
        currentFirstSetting().regex = null;
        currentFirstSetting().criterion = "";
        input.style.borderColor = "red";
        errorMessage.style.display = "inline";
        return;
      }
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
      new ListFilter(list, currentSetting()).apply();
    });

    const saveButton = wrapper.querySelector<HTMLButtonElement>(
      '[name="listil-save-button"]'
    )!;
    saveButton.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      new ListSettingRepository().save(
        await createListSettingStorageKey(list.id),
        listSetting
      );
    });

    const settingSelect = wrapper.querySelector<HTMLSelectElement>(
      '[name="listil-setting-select"]'
    )!;
    for (const key in listSetting.filterSettingSet) {
      const option = document.createElement("option");
      option.value = key;
      option.text = listSetting.filterSettingSet[key].name || key;
      settingSelect.appendChild(option);
    }
    settingSelect.value = currentKey;
    settingSelect.addEventListener("change", () => {
      currentKey = settingSelect.value;
      const newSetting = listSetting.filterSettingSet[currentKey];
      console.log("DEBUG", currentKey, newSetting);
      new ListFilter(list, newSetting).apply();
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
    this.initCheckbox(markerBox, setting.marker, (state) => {
      currentFirstSetting().marker = state;
      new ListFilter(list, currentSetting()).apply();
    });

    const highlightBox = wrapper.querySelector<HTMLInputElement>(
      'input[name="highlight"]'
    )!;
    this.initCheckbox(highlightBox, setting.highlight, (state) => {
      currentFirstSetting().highlight = state;
      new ListFilter(list, currentSetting()).apply();
    });

    const grayOutBox = wrapper.querySelector<HTMLInputElement>(
      'input[name="grayout-others"]'
    )!;
    this.initCheckbox(grayOutBox, setting.grayOut, (state) => {
      currentFirstSetting().grayOut = state;
      new ListFilter(list, currentSetting()).apply();
    });

    const narrowBox = wrapper.querySelector<HTMLInputElement>(
      'input[name="narrow-others"]'
    )!;
    this.initCheckbox(narrowBox, setting.narrow, (state) => {
      currentFirstSetting().narrow = state;
      new ListFilter(list, currentSetting()).apply();
    });

    const hideBox = wrapper.querySelector<HTMLInputElement>(
      'input[name="hide-others"]'
    )!;
    this.initCheckbox(hideBox, setting.hide, (state) => {
      currentFirstSetting().hide = state;
      new ListFilter(list, currentSetting()).apply();
    });

    const advancedBtn = wrapper.querySelector(
      '[name="listil-advanced-button"]'
    )!;
    advancedBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      new AdvancedSettingsModal(
        listSetting,
        currentKey,
        (newSettingList, newCurrentKey) => {
          new ListFilter(list, newSettingList).apply();
          if (newSettingList.list.length <= 0) {
            throw new Error("Violation. The settingList is Empty.");
          }
          // 基本コントロールの状態を更新
          refreshBasicControls(newSettingList.list[0], newCurrentKey);
        }
      ).open();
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
      settingSelect.length = 0;
      for (const key in listSetting.filterSettingSet) {
        const option = document.createElement("option");
        option.value = key;
        option.text = listSetting.filterSettingSet[key].name || key;
        settingSelect.appendChild(option);
      }
      settingSelect.value = newCurrentKey;
      (invertBox as HTMLInputElement).checked = firstSetting.invertMatch;
      (markerBox as HTMLInputElement).checked = firstSetting.marker;
      (highlightBox as HTMLInputElement).checked = firstSetting.highlight;
      (grayOutBox as HTMLInputElement).checked = firstSetting.grayOut;
      (narrowBox as HTMLInputElement).checked = firstSetting.narrow;
      (hideBox as HTMLInputElement).checked = firstSetting.hide;
    }
  }
}

/**
 * idを付加する。既にidがある場合はスキップ。
 */
