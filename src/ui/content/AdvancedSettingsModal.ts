import { colorClassSelect } from "@/Dom/colorSelect";
import { dragAndDrop } from "@/Dom/dragAndDrop";
import { defaultSetting } from "@/contexts/list-settings/domain/FilterSetting";
import type {
  FilterSettingInterface,
  FilterSettingList,
  ListSettingInterface,
} from "@/contexts/list-settings/domain/FilterSetting";
import { listilModal } from "./views/listilModal";
import { listilModalSettingEditor } from "./views/listilModalSettingEditor";
import { ControlFactory } from "./ControlFactory";

export class AdvancedSettingsModal {
  private listSetting: ListSettingInterface;
  private currentKey: string;
  private modal: HTMLDivElement;
  private onchange: (
    settingList: FilterSettingList,
    currentKey: string
  ) => void;

  constructor(
    listSetting: ListSettingInterface,
    currentKey: string,
    onchange: (settingList: FilterSettingList, currentKey: string) => void
  ) {
    this.listSetting = listSetting;
    this.currentKey = currentKey;
    this.modal = this.createModal();
    this.onchange = onchange;

    const modalBody = this.modal.querySelector<HTMLElement>(
      '[data-name="listil-modal-content"]'
    )!;
    dragAndDrop(modalBody).apply();
  }

  private currentSettingList(): FilterSettingList {
    return this.listSetting.filterSettingSet[this.currentKey];
  }

  public open(): void {
    document.body.appendChild(this.modal);
  }

  private createModal(): HTMLDivElement {
    const modal = listilModal();

    const overlay = modal.querySelector<HTMLDivElement>(
      '[data-name="listil-overlay"]'
    )!;
    overlay.addEventListener("click", () => this.close());

    // ▼ 設定切り替え用セレクトボックス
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
      const newModal = this.createModal();
      this.modal.replaceWith(newModal);
      this.modal = newModal;
      this.onchange(this.currentSettingList(), this.currentKey);
    });

    // ▼ 設定名の変更フィールド
    const nameInput = modal.querySelector<HTMLInputElement>(
      '[name="setting-name"]'
    )!;
    nameInput.value = this.currentSettingList().name ?? "";
    nameInput.addEventListener("change", (e) => {
      this.currentSettingList().name = nameInput.value;
      const newModal = this.createModal();
      this.modal.replaceWith(newModal);
      this.modal = newModal;
      this.onchange(this.currentSettingList(), this.currentKey);
    });

    // ▼ 追加ボタン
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
      const newModal = this.createModal();
      this.modal.replaceWith(newModal);
      this.modal = newModal;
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

    const closeBtn = modal.querySelector<HTMLButtonElement>(
      'button[name="close"]'
    )!;
    closeBtn.addEventListener("click", () => this.close());

    return modal;
  }

  private createSettingEditor(
    setting: FilterSettingInterface,
    index: number
  ): HTMLElement {
    const wrapper = listilModalSettingEditor();

    const title = wrapper.querySelector('[data-name="setting-no"]')!;
    title.textContent = `#${index + 1}`;

    const input = wrapper.querySelector<HTMLInputElement>(
      'input[name="listil-pattern-input"]'
    )!;
    input.value = setting.regex?.source ?? setting.criterion;

    // エラーメッセージ表示用
    const errorMessage = wrapper.querySelector<HTMLSpanElement>(
      '[data-name="listil-pattern-error"]'
    )!;
    errorMessage.style.display = "none";

    input.addEventListener("change", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      const str = input.value.trim();
      if (str === "") {
        setting.regex = null;
        setting.criterion = "";
        input.style.borderColor = ""; // 通常の枠に戻す
        errorMessage.style.display = "none";
        this.onchange(this.currentSettingList(), this.currentKey);
        return;
      }
      if (str.charAt(0) === "*") {
        setting.regex = null;
        setting.criterion = str;
        // 正常な場合：装飾をリセット
        input.style.borderColor = "";
        errorMessage.style.display = "none";
        this.onchange(this.currentSettingList(), this.currentKey);
        return;
      }
      try {
        setting.regex = new RegExp(str, "i");
        setting.criterion = "";
        // 正常な場合：装飾をリセット
        input.style.borderColor = "";
        errorMessage.style.display = "none";
        this.onchange(this.currentSettingList(), this.currentKey);
        return;
      } catch (err) {
        // エラーの場合：赤枠＋エラーメッセージ
        setting.regex = null;
        setting.criterion = "";
        input.style.borderColor = "red";
        errorMessage.style.display = "inline";
        return;
      }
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

    const controlFactory = new ControlFactory();
    const markerCheckbox = wrapper.querySelector<HTMLInputElement>(
      'input[name="marker"]'
    )!;
    controlFactory.initCheckbox(markerCheckbox, setting.marker, (checked) => {
      setting.marker = checked;
      this.onchange(this.currentSettingList(), this.currentKey);
    });

    const highlightCheckbox = wrapper.querySelector<HTMLInputElement>(
      'input[name="highlight"]'
    )!;
    controlFactory.initCheckbox(
      highlightCheckbox,
      setting.highlight,
      (checked) => {
        setting.highlight = checked;
        this.onchange(this.currentSettingList(), this.currentKey);
      }
    );

    const grayOutCheckbox = wrapper.querySelector<HTMLInputElement>(
      'input[name="grayout-others"]'
    )!;
    controlFactory.initCheckbox(grayOutCheckbox, setting.grayOut, (checked) => {
      setting.grayOut = checked;
      this.onchange(this.currentSettingList(), this.currentKey);
    });

    const narrowCheckbox = wrapper.querySelector<HTMLInputElement>(
      'input[name="narrow-others"]'
    )!;
    controlFactory.initCheckbox(narrowCheckbox, setting.narrow, (checked) => {
      setting.narrow = checked;
      this.onchange(this.currentSettingList(), this.currentKey);
    });

    const hidecheckbox = wrapper.querySelector<HTMLInputElement>(
      'input[name="hide-others"]'
    )!;
    controlFactory.initCheckbox(hidecheckbox, setting.hide, (checked) => {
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
      this.modal.remove(); // 再生成
      this.modal = this.createModal();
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
    this.modal.remove();
  }
}

