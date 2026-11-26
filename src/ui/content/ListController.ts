import { ListFilter } from "@/contexts/filtering/application/ApplyFilter";
import { MarkLite } from "@/contexts/filtering/infrastructure/MarkLite";
import { assignListIds } from "@/contexts/list-detection/application/assignListIds";
import { findContentContainers } from "@/contexts/list-detection/application/FindLists";
import { ListFinder } from "@/contexts/list-detection/application/ListFinder";
import { addPseudoType } from "@/contexts/list-detection/domain/PseudoType";
import { createListSettingStorageKey } from "@/contexts/list-settings/application/CreateStorageKey";
import type { ListSettingsSession } from "@/contexts/list-settings/application/ListSettingsSession";
import {
  defaultSetting,
  type FilterSettingInterface,
  type FilterSettingList,
  type ListSettingInterface,
} from "@/contexts/list-settings/domain/FilterSetting";
import { ControlFactory } from "./ControlFactory";
import {
  runIgnoringListDomObserver,
  runIgnoringListDomObserverAsync,
} from "./listDomObserverGuard";
import { controlsRoot } from "./views/controlsRoot";

/**
 * 1 リスト分のコントロールとフィルタ状態を保持する。
 */
export class ListController {
  private listVisible = true;
  private readonly originalDisplay: string;
  currentKey = "setting1";

  constructor(
    readonly list: HTMLElement,
    readonly rootDiv: HTMLElement,
    public listSetting: ListSettingInterface<FilterSettingInterface>
  ) {
    this.originalDisplay = list.style.display;
    list.dataset.listilOwned = "1";
    list.dataset.listSettingId = list.id;
  }

  getActiveSettingList(): FilterSettingList {
    return this.listSetting.filterSettingSet[this.currentKey];
  }

  reapply(): void {
    runIgnoringListDomObserver(() => {
      new ListFilter(this.list, this.getActiveSettingList()).apply();
    });
  }

  toggleListVisibility(): boolean {
    this.listVisible = !this.listVisible;
    this.list.style.display = this.listVisible ? "" : "none";
    return this.listVisible;
  }

  dispose(): void {
    runIgnoringListDomObserver(() => {
      new ListFilter(this.list, {
        name: "dispose",
        list: [defaultSetting],
      }).clear();
      this.list.style.display = this.originalDisplay;
      delete this.list.dataset.listilOwned;
      this.rootDiv.remove();
    });
  }

  isConnected(): boolean {
    return this.list.isConnected;
  }
}

/**
 * ページ上の管理中リストのレジストリ。
 */
export class ListControllerRegistry {
  private readonly byId = new Map<string, ListController>();

  get(listId: string): ListController | undefined {
    return this.byId.get(listId);
  }

  getByElement(list: HTMLElement): ListController | undefined {
    if (!list.id) {
      return undefined;
    }
    return this.byId.get(list.id);
  }

  has(list: HTMLElement): boolean {
    return Boolean(list.id && this.byId.has(list.id));
  }

  /** テスト用 */
  size(): number {
    return this.byId.size;
  }

  findManagedListAncestor(node: Node): HTMLElement | undefined {
    const el =
      node instanceof HTMLElement ? node : (node.parentElement ?? undefined);
    if (!el) {
      return undefined;
    }
    const owned = el.closest<HTMLElement>('[data-listil-owned="1"]');
    if (!owned) {
      return undefined;
    }
    return this.has(owned) ? owned : undefined;
  }

  /**
   * 擬似リスト付与・ID 採番のあと設定を読み、新規 attach / 切断 dispose を行う。
   */
  async reconcile(
    session: ListSettingsSession,
    options: { skipReload?: boolean } = {}
  ): Promise<void> {
    await runIgnoringListDomObserverAsync(async () => {
      this.disposeDisconnected();

      const contentContainers = findContentContainers();
      contentContainers.forEach((container) => {
        addPseudoType(container);
      });
      contentContainers.forEach((container) => {
        assignListIds(container);
      });

      await session.load(options.skipReload ?? false);

      const lists = new ListFinder(contentContainers).findLists();
      const seenIds = new Set<string>();

      for (const list of lists) {
        if (!list.id) {
          continue;
        }
        seenIds.add(list.id);
        if (this.byId.has(list.id)) {
          continue;
        }
        await this.attach(list, session);
      }

      for (const [id, controller] of [...this.byId.entries()]) {
        if (!seenIds.has(id) || !controller.isConnected()) {
          controller.dispose();
          this.byId.delete(id);
        }
      }
    });
  }

  reapplyList(list: HTMLElement): void {
    const controller = this.getByElement(list);
    if (!controller) {
      return;
    }
    controller.reapply();
  }

  disposeAll(): void {
    runIgnoringListDomObserver(() => {
      for (const controller of [...this.byId.values()]) {
        controller.dispose();
      }
      this.byId.clear();
      MarkLite.clearAllListilHighlights();
    });
  }

  disposeDisconnected(): void {
    for (const [id, controller] of [...this.byId.entries()]) {
      if (!controller.isConnected()) {
        controller.dispose();
        this.byId.delete(id);
      }
    }
  }

  private async attach(
    list: HTMLElement,
    session: ListSettingsSession
  ): Promise<void> {
    const key = await createListSettingStorageKey(list.id);
    let listSetting = session.get(key);
    if (listSetting == null) {
      await session.load(true);
      listSetting = session.get(key);
    }
    if (listSetting == null) {
      throw new Error(`listSetting is undefined for ${key}`);
    }

    const restoredSettingList = listSetting.filterSettingSet["setting1"];
    restoredSettingList.list = (
      restoredSettingList.list.length > 0
        ? restoredSettingList.list
        : [defaultSetting]
    ).map((setting) => ({ ...defaultSetting, ...setting }));

    const rootDiv = controlsRoot();
    const controller = new ListController(list, rootDiv, listSetting);

    const controls = await new ControlFactory({
      applyFilter: (targetList, settingList) => {
        runIgnoringListDomObserver(() => {
          new ListFilter(targetList, settingList).apply();
        });
      },
      onActiveKeyChange: (activeKey) => {
        controller.currentKey = activeKey;
      },
    }).createFilterControls(list, listSetting);
    controls.style.display = "none";
    rootDiv.appendChild(controls);

    const toggleListBtn = rootDiv.querySelector(
      '[name="listil-showhide-toggle"]'
    )!;
    toggleListBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      const visible = controller.toggleListVisibility();
      toggleListBtn.textContent = visible ? "Hide List" : "Show List";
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

    list.parentNode!.insertBefore(rootDiv, list);
    controller.reapply();
    this.byId.set(list.id, controller);
  }
}

/** content スクリプト寿命の単一レジストリ */
export const listControllerRegistry = new ListControllerRegistry();
