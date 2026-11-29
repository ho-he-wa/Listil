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
import { AdvancedSettingsModal } from "./AdvancedSettingsModal";
import { ControlFactory } from "./ControlFactory";
import {
  runIgnoringListDomObserver,
  runIgnoringListDomObserverAsync,
} from "./listDomObserverGuard";
import { controlsRoot } from "./views/controlsRoot";

const DOCK_HOST_ID = "listil-dock-host";

function ensureDockHost(): HTMLElement {
  let host = document.getElementById(DOCK_HOST_ID);
  if (host) {
    return host;
  }
  host = document.createElement("div");
  host.id = DOCK_HOST_ID;
  host.className = "listil-dock-host";
  (document.body ?? document.documentElement).appendChild(host);
  return host;
}

function removeDockHostIfEmpty(): void {
  const host = document.getElementById(DOCK_HOST_ID);
  if (host && host.childElementCount === 0) {
    host.remove();
  }
}

function flashListFocus(list: HTMLElement): void {
  list.classList.add("listil-list-focus");
  window.setTimeout(() => {
    list.classList.remove("listil-list-focus");
  }, 1200);
}

/**
 * 1 リスト分のコントロールとフィルタ状態を保持する。
 */
export class ListController {
  private listVisible = true;
  private readonly originalDisplay: string;
  currentKey = "setting1";
  private unbindHover: (() => void) | undefined;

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

  /** 条件変更など。clear して全件適用 */
  applyFull(): void {
    runIgnoringListDomObserver(() => {
      new ListFilter(this.list, this.getActiveSettingList()).apply();
    });
  }

  /**
   * MutationObserver 追記・行内更新向け。
   * dirtyItems がある行は一度外してから再適用。それ以外の未適用行だけ足す。
   */
  reapply(dirtyItems?: Iterable<HTMLElement>): void {
    runIgnoringListDomObserver(() => {
      new ListFilter(
        this.list,
        this.getActiveSettingList()
      ).applyIncremental(dirtyItems);
    });
  }

  toggleListVisibility(): boolean {
    this.listVisible = !this.listVisible;
    this.list.style.display = this.listVisible ? "" : "none";
    return this.listVisible;
  }

  bindHoverActivate(onActivate: () => void): void {
    this.unbindHover?.();
    const handler = () => onActivate();
    this.list.addEventListener("pointerenter", handler);
    this.unbindHover = () => {
      this.list.removeEventListener("pointerenter", handler);
    };
  }

  dispose(): void {
    runIgnoringListDomObserver(() => {
      this.unbindHover?.();
      this.unbindHover = undefined;
      new ListFilter(this.list, {
        name: "dispose",
        list: [defaultSetting],
      }).clear();
      this.list.style.display = this.originalDisplay;
      this.list.classList.remove("listil-list-focus");
      delete this.list.dataset.listilOwned;
      this.rootDiv.remove();
      removeDockHostIfEmpty();
    });
  }

  isConnected(): boolean {
    return this.list.isConnected;
  }
}

/**
 * ページ上の管理中リストのレジストリ。
 * ドックは常に最大1本表示。リストへのホバーで対象を切替え、外れても維持する。
 */
export class ListControllerRegistry {
  private readonly byId = new Map<string, ListController>();
  private activeId: string | undefined;
  /** 見た目は1本なので、コントロール展開は全ドック共通 */
  private controlsExpanded = false;
  private advancedSessionActive = false;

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

  /** テスト用: いまドックに出しているリスト ID */
  getActiveId(): string | undefined {
    return this.activeId;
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
          this.disposeController(id, controller);
        }
      }

      this.ensureActiveVisible();
    });
  }

  reapplyList(list: HTMLElement, dirtyItems?: Iterable<HTMLElement>): void {
    const controller = this.getByElement(list);
    if (!controller) {
      return;
    }
    controller.reapply(dirtyItems);
  }

  disposeAll(): void {
    runIgnoringListDomObserver(() => {
      for (const [id, controller] of [...this.byId.entries()]) {
        this.disposeController(id, controller);
      }
      this.activeId = undefined;
      this.controlsExpanded = false;
      this.advancedSessionActive = false;
      MarkLite.clearAllListilHighlights();
    });
  }

  /** テスト用 */
  isControlsExpanded(): boolean {
    return this.controlsExpanded;
  }

  toggleControlsExpanded(): boolean {
    this.controlsExpanded = !this.controlsExpanded;
    this.syncControlsExpanded();
    if (this.controlsExpanded && this.activeId) {
      const active = this.byId.get(this.activeId);
      if (active) {
        flashListFocus(active.list);
      }
    }
    return this.controlsExpanded;
  }

  private syncControlsExpanded(): void {
    const showControls =
      this.controlsExpanded && !this.advancedSessionActive;
    for (const controller of this.byId.values()) {
      const controls = controller.rootDiv.querySelector<HTMLElement>(
        ".listil-controls"
      );
      const toggleBtn = controller.rootDiv.querySelector<HTMLElement>(
        '[name="listil-onoff-toggle"]'
      );
      if (controls) {
        controls.style.display = showControls ? "" : "none";
      }
      if (toggleBtn) {
        toggleBtn.textContent = this.controlsExpanded
          ? "Hide Controls"
          : "Show Controls";
      }
    }
  }

  /** Advanced 編集中はホバー切替を止め、ドック全体を隠す */
  beginAdvancedSession(): void {
    this.advancedSessionActive = true;
    this.syncDockVisibility();
    this.syncControlsExpanded();
  }

  endAdvancedSession(): void {
    this.advancedSessionActive = false;
    this.syncDockVisibility();
    this.syncControlsExpanded();
  }

  /** テスト用 */
  isAdvancedSessionActive(): boolean {
    return this.advancedSessionActive;
  }

  disposeDisconnected(): void {
    for (const [id, controller] of [...this.byId.entries()]) {
      if (!controller.isConnected()) {
        this.disposeController(id, controller);
      }
    }
    this.ensureActiveVisible();
  }

  /** ホバー／初回 attach でドック対象を切替える。外れてもクリアしない。 */
  setActive(listId: string): void {
    if (this.advancedSessionActive) {
      return;
    }
    if (!this.byId.has(listId)) {
      return;
    }
    if (this.activeId === listId) {
      this.syncDockVisibility();
      return;
    }
    this.activeId = listId;
    this.syncDockVisibility();
  }

  private syncDockVisibility(): void {
    for (const [id, controller] of this.byId) {
      // Advanced 中はトグル行も含めドックを出さない
      controller.rootDiv.hidden =
        this.advancedSessionActive || id !== this.activeId;
    }
  }

  private ensureActiveVisible(): void {
    if (this.activeId && this.byId.has(this.activeId)) {
      this.syncDockVisibility();
      return;
    }
    const first = this.byId.keys().next().value as string | undefined;
    this.activeId = first;
    this.syncDockVisibility();
  }

  private disposeController(id: string, controller: ListController): void {
    controller.dispose();
    this.byId.delete(id);
    if (this.activeId === id) {
      this.activeId = undefined;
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

    const dockLabel = rootDiv.querySelector<HTMLElement>(
      '[data-name="listil-dock-label"]'
    );
    if (dockLabel) {
      dockLabel.textContent = list.id || "list";
      dockLabel.title = list.id || "";
    }

    const controls = await new ControlFactory({
      applyFilter: (targetList, settingList) => {
        runIgnoringListDomObserver(() => {
          new ListFilter(targetList, settingList).apply();
        });
      },
      onActiveKeyChange: (activeKey) => {
        controller.currentKey = activeKey;
      },
      openAdvancedSettings: (listSettingForModal, currentKey, onchange) => {
        this.beginAdvancedSession();
        new AdvancedSettingsModal(
          listSettingForModal,
          currentKey,
          onchange,
          () => this.endAdvancedSession()
        ).open();
      },
    }).createFilterControls(list, listSetting);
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

    const toggleControlsBtn = rootDiv.querySelector(
      '[name="listil-onoff-toggle"]'
    )!;
    toggleControlsBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      this.toggleControlsExpanded();
    });

    ensureDockHost().appendChild(rootDiv);
    this.byId.set(list.id, controller);
    controller.bindHoverActivate(() => {
      this.setActive(list.id);
    });

    if (!this.activeId) {
      this.setActive(list.id);
    } else {
      rootDiv.hidden = true;
    }

    // 共通の展開状態を新規ドックにも反映
    this.syncControlsExpanded();
    // 初回はフル適用（以降の追記は reapply = 差分）
    controller.applyFull();
  }
}

/** content スクリプト寿命の単一レジストリ */
export const listControllerRegistry = new ListControllerRegistry();
