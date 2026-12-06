import { MarkLite } from "@/contexts/filtering/infrastructure/MarkLite";
import { assignListIds } from "@/contexts/list-detection/application/assignListIds";
import { findContentContainers } from "@/contexts/list-detection/application/FindLists";
import { ListFinder } from "@/contexts/list-detection/application/ListFinder";
import { addPseudoType } from "@/contexts/list-detection/domain/PseudoType";
import { createListSettingStorageKey } from "@/contexts/list-settings/application/CreateStorageKey";
import type { ListSettingsSession } from "@/contexts/list-settings/application/ListSettingsSession";
import { defaultSetting } from "@/contexts/list-settings/domain/FilterSetting";
import { AdvancedSettingsModal } from "./AdvancedSettingsModal";
import { ListController } from "./ListController";
import { ControlFactory } from "./ControlFactory";
import {
  flashControllerDockLabel,
  flashControllerList,
  syncDockControlsExpanded,
  syncDockVisibility,
} from "./dockDisplayController";
import { disposeDockHostDrag, ensureDockHostDrag } from "./dockDrag";
import {
  applyDockHostUiHidden,
  ensureDockHost,
  flashListFocus,
  isDockHostUiHidden,
  resetDockHostPosition,
} from "./dockHost";
import {
  isMoveTowardPoint,
  type Point,
} from "./hoverTowardDock";
import {
  runIgnoringListDomObserver,
  runIgnoringListDomObserverAsync,
} from "./listDomObserverGuard";
import { controlsRoot } from "./views/controlsRoot";

/** 既に別リストが active のとき、切替までに要するホバー滞留時間 */
export const HOVER_ACTIVATE_MS = 300;

/**
 * ページ上の管理中リストのレジストリ。
 * ドックは常に最大1本表示。リストへのホバーで対象を切替え、外れても維持する。
 * 切替は滞留後。ドックへ向かう移動中は滞留をやり直して奪われないようにする。
 */
export class ListControllerRegistry {
  private readonly byId = new Map<string, ListController>();
  /** ドック表示用の番号（接続中は固定、切断で解放して再利用） */
  private readonly listNumbers = new Map<string, number>();
  private activeId: string | undefined;
  /** 見た目は1本なので、コントロール展開は全ドック共通 */
  private controlsExpanded = false;
  private advancedSessionActive = false;
  private hoverActivateTimer: ReturnType<typeof setTimeout> | undefined;
  private pendingHoverId: string | undefined;
  private lastPointer: Point | undefined;
  private pointerTracking = false;
  private readonly onDocumentPointerMove = (e: PointerEvent): void => {
    const curr = { x: e.clientX, y: e.clientY };
    const prev = this.lastPointer;
    this.lastPointer = curr;
    if (!prev || !this.pendingHoverId || this.advancedSessionActive) {
      return;
    }
    const dock = this.getVisibleDockCenter();
    if (!dock) {
      return;
    }
    if (!isMoveTowardPoint(prev, curr, dock)) {
      return;
    }
    // コントローラ方向へ動いている間は切替タイマーをやり直す
    this.restartPendingHoverActivate();
  };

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
      this.clearPendingHoverActivate();
      this.stopPointerTracking();
      for (const [id, controller] of [...this.byId.entries()]) {
        this.disposeController(id, controller);
      }
      this.activeId = undefined;
      this.controlsExpanded = false;
      this.advancedSessionActive = false;
      applyDockHostUiHidden(false);
      disposeDockHostDrag();
      MarkLite.clearAllListilHighlights();
    });
  }

  /** テスト用 */
  isControlsExpanded(): boolean {
    return this.controlsExpanded;
  }

  toggleControlsExpanded(): boolean {
    this.controlsExpanded = !this.controlsExpanded;
    // 展開→畳みに戻したら右下デフォルト（ドラッグ位置は持ち越さない）
    if (!this.controlsExpanded) {
      resetDockHostPosition();
    }
    this.syncControlsExpanded();
    this.syncDockCollapsedDragClass();
    return this.controlsExpanded;
  }

  private syncControlsExpanded(): void {
    syncDockControlsExpanded(
      this.byId.values(),
      this.controlsExpanded,
      this.advancedSessionActive
    );
    this.syncDockCollapsedDragClass();
  }

  /** 畳み時だけ掴める見た目（cursor） */
  private syncDockCollapsedDragClass(): void {
    const host = document.getElementById("listil-dock-host");
    if (!host) {
      return;
    }
    const draggable =
      !this.controlsExpanded &&
      !this.advancedSessionActive &&
      !isDockHostUiHidden();
    host.classList.toggle("listil-dock-host--draggable", draggable);
  }

  private canDragCollapsedDock(): boolean {
    return (
      !this.controlsExpanded &&
      !this.advancedSessionActive &&
      !isDockHostUiHidden()
    );
  }

  /** Advanced 編集中はホバー切替を止め、ドック全体を隠す */
  beginAdvancedSession(): void {
    this.advancedSessionActive = true;
    this.syncDockVisibility();
    this.syncControlsExpanded();
  }

  endAdvancedSession(): void {
    this.advancedSessionActive = false;
    resetDockHostPosition();
    this.syncDockVisibility();
    this.syncControlsExpanded();
  }

  /** テスト用 */
  isAdvancedSessionActive(): boolean {
    return this.advancedSessionActive;
  }

  /**
   * ドック UI だけ隠す（フィルタは維持。設定には保存せず、リロードで戻る）。
   */
  hideDockUi(): void {
    applyDockHostUiHidden(true);
    this.syncDockCollapsedDragClass();
  }

  /** Popup などからドック UI を再表示する */
  showDockUi(): void {
    applyDockHostUiHidden(false);
    this.syncDockVisibility();
    this.syncDockCollapsedDragClass();
  }

  /** テスト用 */
  isDockUiHidden(): boolean {
    return isDockHostUiHidden();
  }

  disposeDisconnected(): void {
    for (const [id, controller] of [...this.byId.entries()]) {
      if (!controller.isConnected()) {
        this.disposeController(id, controller);
      }
    }
    this.ensureActiveVisible();
  }

  /**
   * ホバーでの対象切替要求。初回（active 未設定）は即時、切替は滞留後。
   * Advanced 中は無視。外れても active はクリアしない。
   */
  requestHoverActivate(listId: string): void {
    if (this.advancedSessionActive) {
      return;
    }
    if (!this.byId.has(listId)) {
      return;
    }
    if (this.activeId === listId) {
      this.clearPendingHoverActivate();
      this.syncDockVisibility();
      return;
    }
    if (this.activeId === undefined) {
      this.setActive(listId);
      return;
    }
    if (this.pendingHoverId === listId) {
      return;
    }
    this.schedulePendingHoverActivate(listId);
  }

  /** 滞留前にリストを出たら、その候補の切替予約だけ取り消す */
  cancelHoverActivate(listId: string): void {
    if (this.pendingHoverId === listId) {
      this.clearPendingHoverActivate();
    }
  }

  private schedulePendingHoverActivate(listId: string): void {
    this.clearPendingHoverActivate();
    this.ensurePointerTracking();
    this.pendingHoverId = listId;
    this.hoverActivateTimer = setTimeout(() => {
      this.hoverActivateTimer = undefined;
      this.pendingHoverId = undefined;
      this.setActive(listId);
    }, HOVER_ACTIVATE_MS);
  }

  private restartPendingHoverActivate(): void {
    const listId = this.pendingHoverId;
    if (!listId) {
      return;
    }
    this.schedulePendingHoverActivate(listId);
  }

  private clearPendingHoverActivate(): void {
    if (this.hoverActivateTimer !== undefined) {
      clearTimeout(this.hoverActivateTimer);
      this.hoverActivateTimer = undefined;
    }
    this.pendingHoverId = undefined;
  }

  private ensurePointerTracking(): void {
    if (this.pointerTracking) {
      return;
    }
    document.addEventListener("pointermove", this.onDocumentPointerMove, true);
    this.pointerTracking = true;
  }

  private stopPointerTracking(): void {
    if (!this.pointerTracking) {
      return;
    }
    document.removeEventListener(
      "pointermove",
      this.onDocumentPointerMove,
      true
    );
    this.pointerTracking = false;
    this.lastPointer = undefined;
  }

  private getVisibleDockCenter(): Point | undefined {
    const root = Array.from(
      document.querySelectorAll<HTMLElement>(".listil-root.listil-dock")
    ).find((el) => !el.hidden);
    if (!root) {
      return undefined;
    }
    const r = root.getBoundingClientRect();
    if (r.width <= 0 && r.height <= 0) {
      return undefined;
    }
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  /** ホバー／初回 attach でドック対象を切替える。外れてもクリアしない。 */
  setActive(listId: string): void {
    if (this.advancedSessionActive) {
      return;
    }
    if (!this.byId.has(listId)) {
      return;
    }
    this.clearPendingHoverActivate();
    if (this.activeId === listId) {
      this.syncDockVisibility();
      return;
    }
    const switched = this.activeId !== undefined;
    this.activeId = listId;
    this.syncDockVisibility();
    if (switched) {
      this.flashActiveDockLabel();
    }
  }

  private flashActiveDockLabel(): void {
    if (!this.activeId) {
      return;
    }
    flashControllerDockLabel(this.byId.get(this.activeId));
  }

  private flashActiveList(): void {
    if (!this.activeId) {
      return;
    }
    flashControllerList(this.byId.get(this.activeId));
  }

  private syncDockVisibility(): void {
    syncDockVisibility(this.byId, this.activeId, this.advancedSessionActive);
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
    this.cancelHoverActivate(id);
    controller.dispose();
    this.byId.delete(id);
    this.listNumbers.delete(id);
    if (this.activeId === id) {
      this.activeId = undefined;
    }
    if (this.byId.size === 0) {
      disposeDockHostDrag();
    }
  }

  /** 接続中の番号は固定し、未使用の最小番号（1始まり）を割り当てる */
  private assignListNumber(id: string): number {
    const existing = this.listNumbers.get(id);
    if (existing !== undefined) {
      return existing;
    }
    const used = new Set(this.listNumbers.values());
    let number = 1;
    while (used.has(number)) {
      number++;
    }
    this.listNumbers.set(id, number);
    return number;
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
      const number = this.assignListNumber(list.id);
      dockLabel.textContent = `List ${number}`;
      dockLabel.title = `Temporary name assigned by Listil (internal ID: ${list.id})`;
    }

    const controls = await new ControlFactory({
      applyFilter: (targetList, settingList) => {
        runIgnoringListDomObserver(() => {
          controller.applySettingList(settingList);
        });
      },
      onActiveKeyChange: (activeKey) => {
        controller.currentKey = activeKey;
      },
      openAdvancedSettings: (
        listSettingForModal,
        currentKey,
        onchange,
        saveSession
      ) => {
        this.beginAdvancedSession();
        new AdvancedSettingsModal(
          listSettingForModal,
          currentKey,
          onchange,
          () => this.endAdvancedSession(),
          () => this.flashActiveList(),
          saveSession,
          list
        ).open();
      },
    }).createFilterControls(list, listSetting);
    rootDiv.appendChild(controls);

    const toggleControlsBtn = rootDiv.querySelector(
      '[name="listil-onoff-toggle"]'
    )!;
    toggleControlsBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      this.toggleControlsExpanded();
    });

    const hideDockBtn = rootDiv.querySelector<HTMLButtonElement>(
      '[name="listil-hide-dock"]'
    );
    hideDockBtn?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      this.hideDockUi();
    });

    ensureDockHost().appendChild(rootDiv);
    ensureDockHostDrag(() => this.canDragCollapsedDock());
    this.syncDockCollapsedDragClass();
    this.byId.set(list.id, controller);
    rootDiv.addEventListener("pointerenter", () => {
      flashListFocus(list);
    });
    controller.bindHoverActivate(
      () => this.requestHoverActivate(list.id),
      () => this.cancelHoverActivate(list.id)
    );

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
