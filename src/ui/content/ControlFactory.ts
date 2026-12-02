import { Logger } from "@/shared/infrastructure/logging/Logger";
import { ListFilter } from "@/contexts/filtering/application/ApplyFilter";
import { createListSettingStorageKey } from "@/contexts/list-settings/application/CreateStorageKey";
import type {
  FilterSettingInterface,
  FilterSettingList,
  ListSettingInterface,
} from "@/contexts/list-settings/domain/FilterSetting";
import { ListSettingRepository } from "@/contexts/list-settings/infrastructure/ListSettingRepository";
import {
  AdvancedSettingsModal,
  type AdvancedSaveSession,
} from "./AdvancedSettingsModal";
import { bindFilterEditorControls } from "./bindFilterEditorControls";
import {
  filterControlsTemplate,
  rebuildSettingSelect,
} from "./filterControlsTemplate";
import { initCheckbox } from "./initCheckbox";
import { bindPatternCriteriaHelp } from "./patternCriteriaHelp";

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
  ) => void,
  saveSession: AdvancedSaveSession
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
  await new ListSettingRepository().save(key, listSetting);
};

const defaultOpenAdvancedSettings: OpenAdvancedSettingsFn = (
  listSetting,
  currentKey,
  onchange,
  saveSession
) => {
  new AdvancedSettingsModal(
    listSetting,
    currentKey,
    onchange,
    undefined,
    undefined,
    saveSession
  ).open();
};

const SAVE_LABEL = "Save";
const SAVE_DIRTY_LABEL = "Save*";
const SAVE_TITLE = "Save settings for this list";
const SAVE_DIRTY_TITLE = "Unsaved changes — click to save";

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

    const wrapper = filterControlsTemplate();
    bindPatternCriteriaHelp(wrapper);

    const settingSelect = wrapper.querySelector<HTMLSelectElement>(
      '[name="listil-setting-select"]'
    )!;
    rebuildSettingSelect(
      settingSelect,
      listSetting.filterSettingSet,
      currentKey
    );

    const currentSetting = () => {
      return listSetting.filterSettingSet[settingSelect.value];
    };
    const currentFirstSetting = () => {
      return currentSetting().list[0];
    };

    const saveButton = wrapper.querySelector<HTMLButtonElement>(
      '[name="listil-save-button"]'
    )!;
    let dirty = false;
    const syncSaveButton = () => {
      saveButton.textContent = dirty ? SAVE_DIRTY_LABEL : SAVE_LABEL;
      saveButton.title = dirty ? SAVE_DIRTY_TITLE : SAVE_TITLE;
      saveButton.classList.toggle("is-dirty", dirty);
    };
    const markDirty = () => {
      dirty = true;
      syncSaveButton();
    };
    const clearDirty = () => {
      dirty = false;
      syncSaveButton();
    };
    syncSaveButton();

    const editor = bindFilterEditorControls(wrapper, {
      getSetting: () => currentFirstSetting(),
      onChange: () => {
        markDirty();
        this.applyFilter(list, currentSetting());
      },
      targetList: list,
    });

    settingSelect.addEventListener("change", () => {
      currentKey = settingSelect.value;
      this.onActiveKeyChange?.(currentKey);
      const newSetting = listSetting.filterSettingSet[currentKey];
      Logger.debug(currentKey, newSetting);
      this.applyFilter(list, newSetting);
      refreshBasicControls(newSetting.list[0], currentKey);
    });

    const saveNow = async (): Promise<void> => {
      await this.saveListSetting(list.id, listSetting);
      clearDirty();
    };

    saveButton.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      try {
        await saveNow();
      } catch (err) {
        Logger.error("[listil] Failed to save list setting", err);
        saveButton.title = "Save failed — click to retry";
      }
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
          markDirty();
          this.applyFilter(list, newSettingList);
          if (newSettingList.list.length <= 0) {
            throw new Error("Violation. The settingList is Empty.");
          }
          refreshBasicControls(newSettingList.list[0], newCurrentKey);
        },
        {
          isDirty: () => dirty,
          save: saveNow,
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
      rebuildSettingSelect(
        settingSelect,
        listSetting.filterSettingSet,
        newCurrentKey
      );
      editor.refresh(firstSetting);
    }
  }
}
