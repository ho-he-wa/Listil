import { ListFilter } from "@/contexts/filtering/application/ApplyFilter";
import {
  defaultSetting,
  type FilterSettingInterface,
  type FilterSettingList,
  type ListSettingInterface,
} from "@/contexts/list-settings/domain/FilterSetting";
import { removeDockHostIfEmpty } from "./dockHost";
import { runIgnoringListDomObserver } from "./listDomObserverGuard";
import { cancelSelectionPickMode } from "./selectionPickMode";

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

  applySettingList(settingList: FilterSettingList): void {
    new ListFilter(this.list, settingList).apply();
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

  bindHoverActivate(onActivate: () => void, onCancel?: () => void): void {
    this.unbindHover?.();
    const enter = () => onActivate();
    const leave = () => onCancel?.();
    this.list.addEventListener("pointerenter", enter);
    this.list.addEventListener("pointerleave", leave);
    this.unbindHover = () => {
      this.list.removeEventListener("pointerenter", enter);
      this.list.removeEventListener("pointerleave", leave);
    };
  }

  dispose(): void {
    runIgnoringListDomObserver(() => {
      cancelSelectionPickMode();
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
export {
  HOVER_ACTIVATE_MS,
  ListControllerRegistry,
  listControllerRegistry,
} from "./ListControllerRegistry";
