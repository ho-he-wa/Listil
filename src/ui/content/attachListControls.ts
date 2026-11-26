import { Logger } from "@/shared/infrastructure/logging/Logger";
import { ListFilter } from "@/contexts/filtering/application/ApplyFilter";
import { assignListIds } from "@/contexts/list-detection/application/assignListIds";
import { findContentContainers } from "@/contexts/list-detection/application/FindLists";
import { ListFinder } from "@/contexts/list-detection/application/ListFinder";
import { addPseudoType } from "@/contexts/list-detection/domain/PseudoType";
import { createListSettingStorageKey } from "@/contexts/list-settings/application/CreateStorageKey";
import type { ListSettingsSession } from "@/contexts/list-settings/application/ListSettingsSession";
import { defaultSetting } from "@/contexts/list-settings/domain/FilterSetting";
import { ControlFactory } from "./ControlFactory";
import { controlsRoot } from "./views/controlsRoot";

export async function addListilControlsToLists(
  session: ListSettingsSession,

  skipReload: boolean = false,
  timerName = `[DEBUG][TIMER]${Math.random().toString(
    36
  )} addListilControlsToLists`
) {
  Logger.time(timerName);
  const contentContainers = findContentContainers();
  contentContainers.forEach((container) => {
    addPseudoType(container);
  });
  contentContainers.forEach((container) => {
    assignListIds(container);
  });
  Logger.timeLog(timerName);
  const finder = new ListFinder(contentContainers);
  const lists = finder.findLists();
  Logger.timeLog(timerName);

  await session.load(skipReload);

  lists.forEach(async (list: HTMLElement, index: number) => {
    // listil-root作成済であればスキップする。ただし設定リロードありの場合はスキップなし。スキップはMutationObserverによる再描画を想定したものである。
    const existingListSettingId = list.dataset.listSettingId;
    if (skipReload && existingListSettingId) {
      const prev = list.previousElementSibling;
      if (prev && prev.classList.contains("listil-root")) {
        Logger.debug(
          `Skipped creation of listil-root: a listil-root element has already been created for ${existingListSettingId}.`
        );
        return;
      }
    }

    const listSettingId = `list-${index}`;
    list.dataset.listSettingId = listSettingId;

    // listSettingsに設定がなければデータを追加。リロードはオプション次第
    const key = await createListSettingStorageKey(list.id);
    const listSetting = session.get(key);
    if (listSetting == null) {
      throw new Error("the listSetting is undefined.");
    }
    const restoredSettingList = listSetting?.filterSettingSet["setting1"];
    restoredSettingList.list = (
      restoredSettingList.list.length > 0
        ? restoredSettingList.list
        : [defaultSetting]
    ).map((setting) => {
      // データ仕様変更を考慮してデフォルト設定とマージ
      return { ...defaultSetting, ...setting };
    });
    Logger.debug(`[DEBUG]`, `Loaded setting`, restoredSettingList);

    const rootDiv = controlsRoot();

    const controls = await new ControlFactory().createFilterControls(
      list,
      listSetting
    );
    controls.style.display = "none";
    rootDiv.appendChild(controls);

    let listVisible = true;
    const toggleListBtn = rootDiv.querySelector(
      '[name="listil-showhide-toggle"]'
    )!;
    toggleListBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      listVisible = !listVisible;
      list.style.display = listVisible ? "" : "none";
      toggleListBtn.textContent = listVisible ? "Hide List" : "Show List";
    });

    let controlsVisible = false;
    const toggleControlsBtn = rootDiv.querySelector(
      '[name="listil-onoff-toggle"]'
    )!;
    toggleControlsBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      controlsVisible = !controlsVisible;
      controls.style.display = controlsVisible ? "" : "none";
      toggleControlsBtn.textContent = controlsVisible
        ? "Hide Controls"
        : "Show Controls";
    });

    const parentOfList = list.parentNode!;
    parentOfList.insertBefore(rootDiv, list);

    // リストのフィルターを適用
    new ListFilter(list, restoredSettingList).apply();
  });
  Logger.timeEnd(timerName);
}

/**
 * トグルボタンとUIを削除。フィルタによるスタイルもクリア
 */

export function cleanListilControls() {
  const contentContainers = findContentContainers();
  const finder = new ListFinder(contentContainers);
  const lists = finder.findLists();

  lists.forEach(async (list: HTMLElement, index: number) => {
    // リストのスタイルをクリア。クリアのみなのでダミー設定でフィルターを適用
    const dummySettingList = {
      name: "setting1",
      list: [defaultSetting],
    };
    new ListFilter(list, dummySettingList).clear();
  });

  const elements = document.querySelectorAll('[class~="listil-root"]');
  elements.forEach((el) => el.remove());
}

