import { colorClassSelect } from "@/Dom/colorSelect";
import { dragAndDrop } from "@/Dom/dragAndDrop";
import { defaultSetting } from "@/contexts/list-settings/domain/FilterSetting";
import type {
  FilterSettingInterface,
  FilterSettingList,
  ListSettingInterface,
} from "@/contexts/list-settings/domain/FilterSetting";
import {
  copySettingSetWithAlert,
  pasteSettingSetWithConfirm,
} from "./advancedSettingsClipboard";
import {
  bindFilterEditorControls,
  type FilterEditorControls,
} from "./bindFilterEditorControls";
import { initCheckbox } from "./initCheckbox";
import {
  bindPatternCriteriaHelp,
  type PatternCriteriaHelpBinding,
} from "./patternCriteriaHelp";
import { cancelSelectionPickMode } from "./selectionPickMode";
import { listilModal } from "./views/listilModal";
import { listilModalSettingEditor } from "./views/listilModalSettingEditor";

/**
 * ドックと共有する保存の入口。未保存判定は呼び出し側（ControlFactory）が持つ。
 */
export type AdvancedSaveSession = {
  isDirty: () => boolean;
  save: () => Promise<void>;
};

export class AdvancedSettingsModal {
  private listSetting: ListSettingInterface;
  private currentKey: string;
  private modal: HTMLDivElement;
  private onchange: (
    settingList: FilterSettingList,
    currentKey: string
  ) => void;
  private onClose?: () => void;
  private onFocusList?: () => void;
  private saveSession?: AdvancedSaveSession;
  private targetList?: HTMLElement;
  private disposeDrag: (() => void) | null = null;
  private disposeOutsideClick: (() => void) | null = null;
  private disposeWheel: (() => void) | null = null;
  private helpBindings: PatternCriteriaHelpBinding[] = [];
  private editorBindings: FilterEditorControls[] = [];

  constructor(
    listSetting: ListSettingInterface,
    currentKey: string,
    onchange: (settingList: FilterSettingList, currentKey: string) => void,
    onClose?: () => void,
    onFocusList?: () => void,
    saveSession?: AdvancedSaveSession,
    targetList?: HTMLElement
  ) {
    this.listSetting = listSetting;
    this.currentKey = currentKey;
    this.onchange = onchange;
    this.onClose = onClose;
    this.onFocusList = onFocusList;
    this.saveSession = saveSession;
    this.targetList = targetList;
    this.modal = this.createModal();
    this.attachDrag();
    this.attachWheelContainment();
  }

  /** 設定変更を反映し、ドック側の未保存表示も更新する */
  private notifyChange(): void {
    this.onchange(this.currentSettingList(), this.currentKey);
    this.syncSaveButton();
  }

  private syncSaveButton(root: HTMLElement = this.modal): void {
    const saveBtn = root.querySelector<HTMLButtonElement>(
      'button[name="save-settings"]'
    );
    if (!saveBtn) {
      return;
    }
    const dirty = this.saveSession?.isDirty() ?? false;
    saveBtn.textContent = dirty ? "Save*" : "Save";
    saveBtn.title = dirty
      ? "Unsaved changes — click to save"
      : "Save settings for this list";
    saveBtn.classList.toggle("is-dirty", dirty);
  }

  private async saveSettings(): Promise<void> {
    if (!this.saveSession) {
      return;
    }
    try {
      await this.saveSession.save();
    } catch {
      alert("Failed to save settings.");
    }
    this.syncSaveButton();
  }

  private currentSettingList(): FilterSettingList {
    return this.listSetting.filterSettingSet[this.currentKey];
  }

  public open(): void {
    document.body.appendChild(this.modal);
    this.onFocusList?.();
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

  /** パネル上のホイールをパネル内に閉じ、背後ページへ伝播させない */
  private attachWheelContainment(): void {
    this.disposeWheel?.();
    const content = this.modal.querySelector<HTMLElement>(
      '[data-name="listil-modal-content"]'
    );
    const body = this.modal.querySelector<HTMLElement>(
      '[data-name="listil-modal-body"]'
    );
    if (!content || !body) {
      this.disposeWheel = null;
      return;
    }
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      body.scrollTop += e.deltaY;
    };
    content.addEventListener("wheel", onWheel, { passive: false });
    this.disposeWheel = () => {
      content.removeEventListener("wheel", onWheel);
    };
  }

  private remount(): void {
    this.disposeUiBindings();
    const newModal = this.createModal();
    this.modal.replaceWith(newModal);
    this.modal = newModal;
    this.attachDrag();
    this.attachWheelContainment();
  }

  private disposeUiBindings(): void {
    this.disposeDrag?.();
    this.disposeDrag = null;
    this.disposeOutsideClick?.();
    this.disposeOutsideClick = null;
    this.disposeWheel?.();
    this.disposeWheel = null;
    for (const help of this.helpBindings) {
      help.dispose();
    }
    this.helpBindings = [];
    for (const editor of this.editorBindings) {
      editor.dispose();
    }
    this.editorBindings = [];
    cancelSelectionPickMode();
  }

  private createModal(): HTMLDivElement {
    this.helpBindings = [];
    this.editorBindings = [];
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
      this.notifyChange();
    });

    const renameBtn = modal.querySelector<HTMLButtonElement>(
      'button[name="rename-setting"]'
    )!;
    const nameInput = modal.querySelector<HTMLInputElement>(
      '[name="setting-name"]'
    )!;
    let renameOpen = false;
    const exitRename = (commit: boolean) => {
      if (!renameOpen) {
        return;
      }
      renameOpen = false;
      if (commit) {
        const next = nameInput.value.trim();
        if (next && next !== (this.currentSettingList().name ?? "")) {
          this.currentSettingList().name = next;
          this.remount();
          this.notifyChange();
          return;
        }
      }
      nameInput.hidden = true;
      nameInput.value = this.currentSettingList().name ?? "";
      settingSelect.hidden = false;
      renameBtn.hidden = false;
    };
    renameBtn.addEventListener("click", () => {
      renameOpen = true;
      nameInput.value = this.currentSettingList().name ?? "";
      settingSelect.hidden = true;
      renameBtn.hidden = true;
      nameInput.hidden = false;
      nameInput.focus();
      nameInput.select();
    });
    nameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        exitRename(true);
      } else if (e.key === "Escape") {
        e.preventDefault();
        exitRename(false);
      }
    });
    nameInput.addEventListener("blur", () => {
      exitRename(true);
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
      this.notifyChange();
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

    const settingsMore = modal.querySelector<HTMLDetailsElement>(
      "details.listil-settings-more"
    )!;
    const copySettingsBtn = modal.querySelector<HTMLButtonElement>(
      'button[name="copy-settings"]'
    )!;
    copySettingsBtn.addEventListener("click", () => {
      settingsMore.open = false;
      void this.copySettings();
    });

    const pasteSettingsBtn = modal.querySelector<HTMLButtonElement>(
      'button[name="paste-settings"]'
    )!;
    pasteSettingsBtn.addEventListener("click", () => {
      settingsMore.open = false;
      void this.pasteSettings();
    });

    const saveSettingsBtn = modal.querySelector<HTMLButtonElement>(
      'button[name="save-settings"]'
    )!;
    saveSettingsBtn.addEventListener("click", () => {
      void this.saveSettings();
    });
    this.syncSaveButton(modal);

    const closeCornerBtn = modal.querySelector<HTMLButtonElement>(
      'button[name="close-corner"]'
    )!;
    closeCornerBtn.addEventListener("click", () => this.close());

    modal.addEventListener("pointerenter", () => {
      this.onFocusList?.();
    });

    const onDocumentPointerDown = (e: PointerEvent) => {
      const target = e.target;
      if (!(target instanceof Node)) {
        return;
      }
      modal
        .querySelectorAll<HTMLDetailsElement>(
          "details.listil-includes-menu[open], details.listil-settings-more[open]"
        )
        .forEach((details) => {
          if (!details.contains(target)) {
            details.open = false;
          }
        });
    };
    document.addEventListener("pointerdown", onDocumentPointerDown);
    this.disposeOutsideClick = () => {
      document.removeEventListener("pointerdown", onDocumentPointerDown);
    };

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

    this.editorBindings.push(
      bindFilterEditorControls(wrapper, {
        getSetting: () => setting,
        onChange: () =>
          this.notifyChange(),
        targetList: this.targetList,
      })
    );

    const includesSummary = wrapper.querySelector<HTMLElement>(
      ".listil-includes-toggle"
    )!;
    const syncIncludesSummary = () => {
      const active: string[] = [];
      if (setting.includeHiddenText) active.push("invisible");
      if (setting.includeAttributes) active.push("attributes");
      if (setting.includeFormValues) active.push("form values");
      const count = active.length;
      includesSummary.classList.toggle("is-active", count > 0);
      includesSummary.textContent = count > 0 ? `+${count}` : "+";
      includesSummary.title =
        count > 0
          ? `Includes: ${active.join(", ")}`
          : "Also match invisible text, attributes, or form values";
    };
    syncIncludesSummary();

    const onIncludesChange = () => {
      syncIncludesSummary();
      this.notifyChange();
    };

    const includeHidden = wrapper.querySelector<HTMLInputElement>(
      'input[name="include-hidden-text"]'
    )!;
    initCheckbox(includeHidden, setting.includeHiddenText, (checked) => {
      setting.includeHiddenText = checked;
      onIncludesChange();
    });

    const includeAttributes = wrapper.querySelector<HTMLInputElement>(
      'input[name="include-attributes"]'
    )!;
    initCheckbox(includeAttributes, setting.includeAttributes, (checked) => {
      setting.includeAttributes = checked;
      onIncludesChange();
    });

    const includeFormValues = wrapper.querySelector<HTMLInputElement>(
      'input[name="include-form-values"]'
    )!;
    initCheckbox(includeFormValues, setting.includeFormValues, (checked) => {
      setting.includeFormValues = checked;
      onIncludesChange();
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
      this.notifyChange();
      this.disposeUiBindings();
      this.modal.remove();
      this.modal = this.createModal();
      this.attachDrag();
      this.attachWheelContainment();
      this.open();
    });

    const markerColor = wrapper.querySelector(
      'input[name="marker-color"]'
    )! as HTMLInputElement;
    colorClassSelect(markerColor, setting.markerColor, (v) => {
      setting.markerColor = v;
      this.notifyChange();
    }).apply();
    const invertMarkerColor = wrapper.querySelector(
      'input[name="invert-marker-color"]'
    )! as HTMLInputElement;
    colorClassSelect(invertMarkerColor, setting.invertMarkerColor, (v) => {
      setting.invertMarkerColor = v;
      this.notifyChange();
    }).apply();

    return wrapper;
  }

  private async copySettings(): Promise<void> {
    await copySettingSetWithAlert(this.listSetting.filterSettingSet);
  }

  private async pasteSettings(): Promise<void> {
    const nextSet = await pasteSettingSetWithConfirm();
    if (!nextSet) {
      return;
    }
    this.listSetting.filterSettingSet = nextSet;
    if (!(this.currentKey in nextSet)) {
      this.currentKey = Object.keys(nextSet)[0]!;
    }
    this.remount();
    this.notifyChange();
  }

  private close(): void {
    this.disposeUiBindings();
    this.modal.remove();
    this.onClose?.();
  }
}
