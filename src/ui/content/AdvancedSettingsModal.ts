import { colorClassSelect } from "@/Dom/colorSelect";
import { dragAndDrop } from "@/Dom/dragAndDrop";
import { defaultSetting } from "@/contexts/list-settings/domain/FilterSetting";
import type {
  FilterSettingInterface,
  FilterSettingList,
  ListSettingInterface,
} from "@/contexts/list-settings/domain/FilterSetting";
import { initCheckbox } from "./initCheckbox";
import {
  bindPatternCriteriaHelp,
  type PatternCriteriaHelpBinding,
} from "./patternCriteriaHelp";
import { parsePatternInput } from "./parsePatternInput";
import {
  escapeAsRegexLiteral,
  readTrimmedSelection,
} from "./selectionToPatternInput";
import { listilModal } from "./views/listilModal";
import { listilModalSettingEditor } from "./views/listilModalSettingEditor";

export class AdvancedSettingsModal {
  private listSetting: ListSettingInterface;
  private currentKey: string;
  private modal: HTMLDivElement;
  private onchange: (
    settingList: FilterSettingList,
    currentKey: string
  ) => void;
  private onClose?: () => void;
  private disposeDrag: (() => void) | null = null;
  private helpBindings: PatternCriteriaHelpBinding[] = [];

  constructor(
    listSetting: ListSettingInterface,
    currentKey: string,
    onchange: (settingList: FilterSettingList, currentKey: string) => void,
    onClose?: () => void
  ) {
    this.listSetting = listSetting;
    this.currentKey = currentKey;
    this.onchange = onchange;
    this.onClose = onClose;
    this.modal = this.createModal();
    this.attachDrag();
  }

  private currentSettingList(): FilterSettingList {
    return this.listSetting.filterSettingSet[this.currentKey];
  }

  public open(): void {
    document.body.appendChild(this.modal);
  }

  private attachDrag(): void {
    this.disposeDrag?.();
    const modalBody = this.modal.querySelector<HTMLElement>(
      '[data-name="listil-modal-content"]'
    )!;
    const dnd = dragAndDrop(modalBody);
    dnd.apply();
    this.disposeDrag = () => dnd.dispose();
  }

  private remount(): void {
    this.disposeUiBindings();
    const newModal = this.createModal();
    this.modal.replaceWith(newModal);
    this.modal = newModal;
    this.attachDrag();
  }

  private disposeUiBindings(): void {
    this.disposeDrag?.();
    this.disposeDrag = null;
    for (const help of this.helpBindings) {
      help.dispose();
    }
    this.helpBindings = [];
  }

  private createModal(): HTMLDivElement {
    this.helpBindings = [];
    const modal = listilModal();

    const settingSelect = modal.querySelector<HTMLSelectElement>(
      'select[name="setting-select"]'
    )!;
    for (const key in this.listSetting.filterSettingSet) {
      const option = document.createElement("option");
      option.value = key;
      option.text = this.listSetting.filterSettingSet[key].name ?? "";
      settingSelect.appendChild(option);
    }
    settingSelect.value = this.currentKey;
    settingSelect.addEventListener("change", () => {
      this.currentKey = settingSelect.value;
      this.remount();
      this.onchange(this.currentSettingList(), this.currentKey);
    });

    const nameInput = modal.querySelector<HTMLInputElement>(
      '[name="setting-name"]'
    )!;
    nameInput.value = this.currentSettingList().name ?? "";
    nameInput.addEventListener("change", () => {
      this.currentSettingList().name = nameInput.value;
      this.remount();
      this.onchange(this.currentSettingList(), this.currentKey);
    });

    const addButton = modal.querySelector<HTMLButtonElement>(
      'button[name="add-setting"]'
    )!;
    addButton.addEventListener("click", () => {
      const newKey = `setting_${Date.now()}`;
      const newFilterSettingList: FilterSettingList = {
        name: (this.currentSettingList().name ?? "") + " (Copy)",
        list: this.currentSettingList().list.map((filterSetting) => {
          return Object.assign({}, filterSetting);
        }),
      };
      this.listSetting.filterSettingSet[newKey] = newFilterSettingList;
      this.currentKey = newKey;
      this.remount();
      this.onchange(this.currentSettingList(), this.currentKey);
    });

    const listWrapper = modal.querySelector(
      '[data-name="listil-setting-list"]'
    )!;

    this.currentSettingList().list.forEach((setting, index) => {
      const item = this.createSettingEditor(setting, index);
      listWrapper.appendChild(item);
    });

    const addBtn = modal.querySelector<HTMLButtonElement>(
      'button[name="add-filter"]'
    )!;
    addBtn.addEventListener("click", () => {
      const newSetting = { ...defaultSetting };
      this.currentSettingList().list.push(newSetting);
      const item = this.createSettingEditor(
        newSetting,
        this.currentSettingList().list.length - 1
      );
      listWrapper.appendChild(item);
    });

    const closeCornerBtn = modal.querySelector<HTMLButtonElement>(
      'button[name="close-corner"]'
    )!;
    closeCornerBtn.addEventListener("click", () => this.close());

    return modal;
  }

  private createSettingEditor(
    setting: FilterSettingInterface,
    index: number
  ): HTMLElement {
    const wrapper = listilModalSettingEditor();
    this.helpBindings.push(bindPatternCriteriaHelp(wrapper));

    const title = wrapper.querySelector('[data-name="setting-no"]')!;
    title.textContent = `#${index + 1}`;

    const input = wrapper.querySelector<HTMLInputElement>(
      'input[name="listil-pattern-input"]'
    )!;
    input.value = setting.regex?.source ?? setting.criterion;

    const errorMessage = wrapper.querySelector<HTMLSpanElement>(
      '[data-name="listil-pattern-error"]'
    )!;
    errorMessage.style.display = "none";

    const commitPatternInput = () => {
      const parsed = parsePatternInput(input.value);
      if (!parsed.ok) {
        input.style.borderColor = "red";
        errorMessage.style.display = "inline";
        return;
      }
      setting.regex = parsed.regex;
      setting.criterion = parsed.criterion;
      input.style.borderColor = "";
      errorMessage.style.display = "none";
      this.onchange(this.currentSettingList(), this.currentKey);
    };

    input.addEventListener("change", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      commitPatternInput();
    });

    const selectionPaste = wrapper.querySelector<HTMLButtonElement>(
      '[name="listil-selection-paste"]'
    )!;
    selectionPaste.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      const selected = readTrimmedSelection();
      if (selected == null) {
        return;
      }
      input.value = escapeAsRegexLiteral(selected);
      commitPatternInput();
    });

    const invertCheckbox = wrapper.querySelector<HTMLInputElement>(
      'input[name="invert-matching"]'
    )!;
    invertCheckbox.checked = setting.invertMatch ?? false;
    invertCheckbox.addEventListener("change", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      setting.invertMatch = invertCheckbox.checked;
      this.onchange(this.currentSettingList(), this.currentKey);
    });

    const markerCheckbox = wrapper.querySelector<HTMLInputElement>(
      'input[name="marker"]'
    )!;
    initCheckbox(markerCheckbox, setting.marker, (checked) => {
      setting.marker = checked;
      this.onchange(this.currentSettingList(), this.currentKey);
    });

    const highlightCheckbox = wrapper.querySelector<HTMLInputElement>(
      'input[name="highlight"]'
    )!;
    initCheckbox(highlightCheckbox, setting.highlight, (checked) => {
      setting.highlight = checked;
      this.onchange(this.currentSettingList(), this.currentKey);
    });

    const grayOutCheckbox = wrapper.querySelector<HTMLInputElement>(
      'input[name="grayout-others"]'
    )!;
    initCheckbox(grayOutCheckbox, setting.grayOut, (checked) => {
      setting.grayOut = checked;
      this.onchange(this.currentSettingList(), this.currentKey);
    });

    const narrowCheckbox = wrapper.querySelector<HTMLInputElement>(
      'input[name="narrow-others"]'
    )!;
    initCheckbox(narrowCheckbox, setting.narrow, (checked) => {
      setting.narrow = checked;
      this.onchange(this.currentSettingList(), this.currentKey);
    });

    const hideCheckbox = wrapper.querySelector<HTMLInputElement>(
      'input[name="hide-others"]'
    )!;
    initCheckbox(hideCheckbox, setting.hide, (checked) => {
      setting.hide = checked;
      this.onchange(this.currentSettingList(), this.currentKey);
    });

    const removeBtn = wrapper.querySelector<HTMLButtonElement>(
      'button[name="remove-filter"]'
    )!;
    removeBtn.addEventListener("click", () => {
      if (this.currentSettingList().list.length <= 1) {
        alert("2件以上ある場合のみ削除できます。");
        return;
      }
      this.currentSettingList().list.splice(index, 1);
      this.onchange(this.currentSettingList(), this.currentKey);
      this.disposeUiBindings();
      this.modal.remove();
      this.modal = this.createModal();
      this.attachDrag();
      this.open();
    });

    const markerColor = wrapper.querySelector(
      'input[name="marker-color"]'
    )! as HTMLInputElement;
    colorClassSelect(markerColor, setting.markerColor, (v) => {
      setting.markerColor = v;
      this.onchange(this.currentSettingList(), this.currentKey);
    }).apply();
    const invertMarkerColor = wrapper.querySelector(
      'input[name="invert-marker-color"]'
    )! as HTMLInputElement;
    colorClassSelect(invertMarkerColor, setting.invertMarkerColor, (v) => {
      setting.invertMarkerColor = v;
      this.onchange(this.currentSettingList(), this.currentKey);
    }).apply();

    return wrapper;
  }

  private close(): void {
    this.disposeUiBindings();
    this.modal.remove();
    this.onClose?.();
  }
}
