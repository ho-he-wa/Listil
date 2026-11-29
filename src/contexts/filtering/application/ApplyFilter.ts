import { Logger } from "@/shared/infrastructure/logging/Logger";
import { addCssClass } from "@/Dom/addCssClass";
import { isDisplayNone } from "@/Dom/isDisplayNone";
import { querySelectorAllWithDepth } from "@/Dom/querySelectorAllWithDepth";
import { redrawOf } from "@/Dom/redrawOf";
import { setDataAttr } from "@/Dom/setDataAttr";
import {
  type FilterSettingInterface,
  type FilterSettingList,
} from "@/contexts/list-settings/domain/FilterSetting";
import { PseudoType } from "@/contexts/list-detection/domain/PseudoType";
import { MarkLite } from "../infrastructure/MarkLite";
import type { MarkerFactory } from "../domain/Marking/MarkerFactory";
import { evaluateItemMatch } from "./evaluateItemMatch";

const defaultCreateMarker: MarkerFactory = MarkLite.create;

/**
 * リストフィルター
 */
export class ListFilter {
  private list: HTMLElement;
  private settingList: FilterSettingList;
  private createMarker: MarkerFactory;

  /**
   *
   * @param list 対象リスト
   * @param settingList フィルタ設定の配列
   * @param createMarker マーカー生成（テスト用に差し替え可能）
   */
  constructor(
    list: HTMLElement,
    settingList: FilterSettingList,
    createMarker: MarkerFactory = defaultCreateMarker
  ) {
    this.list = list;
    this.settingList = settingList;
    this.createMarker = createMarker;
  }

  /**
   * リストにフィルターを適用（条件変更など。clear して全件）
   */
  public apply(
    timerName = `[DEBUG][TIMER]${Math.random().toString(36)} ListFilter.apply`
  ): void {
    const redrawOption = {
      // scriptがある場合はエラー回避のためremoveオプションをOFF
      remove: this.list.querySelector("script") == null,
    };
    redrawOf(this.list, redrawOption)
      .edit((listElement) => {
        Logger.time(timerName);
        const items = ListFilter.findListItems(listElement);
        Logger.timeLog(timerName);
        this.clear();
        Logger.timeLog(timerName);
        // 項目ごと: 全フィルタ判定のあと、マッチ側の印 → どれにも非マッチなら others
        for (const item of items) {
          this.applySettingsToItem(item);
        }
        Logger.timeEnd(timerName);
      })
      .show();
  }

  /**
   * 未適用の項目だけに効果を足す（追記・MO 向け）。リスト全体は clear しない。
   * `dirtyItems` は内容変更・再利用された既存行。先にその行だけ効果を外してから再適用する。
   */
  public applyIncremental(
    dirtyItems?: Iterable<HTMLElement>,
    timerName = `[DEBUG][TIMER]${Math.random().toString(
      36
    )} ListFilter.applyIncremental`
  ): void {
    Logger.time(timerName);
    if (dirtyItems) {
      for (const item of dirtyItems) {
        if (!this.list.contains(item)) {
          continue;
        }
        this.removeMarkers(item);
        this.removeHighlight(item);
        this.resetItem(item);
      }
    }
    Logger.timeLog(timerName);
    const items = ListFilter.findListItems(this.list).filter(
      (item) => item.dataset.listilFiltered !== "1"
    );
    Logger.timeLog(timerName);
    for (const item of items) {
      this.applySettingsToItem(item);
    }
    Logger.timeEnd(timerName);
  }

  /**
   * 追加ノードが属するリスト項目を集める（新規行・既存行の子変更の両方）。
   * ヒットした項目は再適用対象（dirty）として扱う。
   */
  public static dirtyItemsFromAdded(
    list: HTMLElement,
    addedNodes: Iterable<Node>
  ): HTMLElement[] {
    const itemSet = new Set(ListFilter.findListItems(list));
    const dirty = new Set<HTMLElement>();
    for (const node of addedNodes) {
      const start: HTMLElement | null =
        node instanceof HTMLElement
          ? node
          : node.parentElement instanceof HTMLElement
            ? node.parentElement
            : null;
      if (!start || !list.contains(start)) {
        continue;
      }
      let cur: HTMLElement | null = start;
      while (cur && cur !== list) {
        if (itemSet.has(cur)) {
          dirty.add(cur);
          break;
        }
        cur = cur.parentElement;
      }
    }
    return [...dirty];
  }

  /**
   * 複数フィルタは OR。マッチしたフィルタの印を積み、どれにもマッチしないときだけ others。
   */
  private applySettingsToItem(item: HTMLElement): void {
    // 元々非表示な要素は無視
    const originallyHidden =
      (item.dataset.ignore ?? null) == null && isDisplayNone(item);
    if (originallyHidden || item.dataset.ignore === "yes") {
      setDataAttr(item, "ignore", "yes");
      return;
    }
    setDataAttr(item, "ignore", "no");

    if (item.classList.contains("listil-hide") || isDisplayNone(item)) {
      // 既に非表示であれば表示の加工しても意味がないのでスキップ
      return;
    }

    this.resetItem(item);

    type EvalRow = {
      setting: FilterSettingInterface;
      isMatchedTarget: boolean;
      isNotMatchedTarget: boolean;
      criterionHitElement: HTMLElement | undefined;
    };

    const rows: EvalRow[] = [];
    let matchedAny = false;
    for (const setting of this.settingList.list) {
      if (!setting.regex && !setting.criterion) {
        continue;
      }
      const { matchedElement, source, isMatchedTarget, isNotMatchedTarget } =
        evaluateItemMatch(item, setting);
      if (isMatchedTarget) {
        matchedAny = true;
      }
      rows.push({
        setting,
        isMatchedTarget,
        isNotMatchedTarget,
        criterionHitElement:
          source === "criterion" ? matchedElement : undefined,
      });
    }

    // マッチ側の印（OR で当たったフィルタごと）
    for (const row of rows) {
      if (!row.isMatchedTarget) {
        continue;
      }
      const { setting, criterionHitElement } = row;
      if (setting.highlight) {
        this.applyHighlight(item);
      }
      if (setting.marker && criterionHitElement) {
        addCssClass(criterionHitElement, "listil-criterion-matched");
        addCssClass(criterionHitElement, "listil-critorion-matched");
        addCssClass(criterionHitElement, setting.markerColor);
      }
      if (setting.marker) {
        this.applyMarkers(item, setting, setting.markerColor);
      }
    }

    // others: どれにもマッチしない項目だけ
    if (!matchedAny) {
      for (const row of rows) {
        if (!row.isNotMatchedTarget) {
          continue;
        }
        const { setting, criterionHitElement } = row;
        if (setting.marker && criterionHitElement) {
          addCssClass(criterionHitElement, "listil-criterion-matched");
          addCssClass(criterionHitElement, "listil-critorion-matched");
          addCssClass(criterionHitElement, setting.invertMarkerColor);
        }
        if (setting.grayOut) {
          addCssClass(item, "listil-grayout");
        }
        if (setting.hide) {
          addCssClass(item, "listil-hide");
        }
        if (setting.narrow) {
          this.applyNarrow(item);
        }
        if (setting.marker) {
          this.applyMarkers(item, setting, setting.invertMarkerColor);
        }
      }
    }

    item.dataset.listilFiltered = "1";
  }

  /**
   * リストのフィルターをクリア（このリストの項目のみ。他リストの Highlight は触らない）
   */
  public clear(): void {
    const items = ListFilter.findListItems(this.list);
    items.forEach((item) => {
      this.removeMarkers(item);
    });
    items.forEach((item) => {
      this.removeHighlight(item);
    });
    items.forEach((item: HTMLElement) => {
      this.resetItem(item);
    });
  }

  /**
   * リスト項目を抽出する
   */
  private static findListItems(list: HTMLElement) {
    let items: HTMLElement[];
    if (list.matches(`[data-pseudotype="${PseudoType.list}"]`)) {
      items = querySelectorAllWithDepth(
        list,
        `[data-pseudotype="${PseudoType.listitem}"]`,
        1
      );
    } else {
      const tag = list.tagName.toLowerCase();
      items =
        tag === "table"
          ? querySelectorAllWithDepth<HTMLElement>(list, "tr", 2).filter(
              (tr) => !ListFilter.shouldExcludeTableRow(tr)
            )
          : querySelectorAllWithDepth(list, "li", 1);
    }
    return items;
  }

  public resetItem(item: HTMLElement) {
    // trの高さ制限用ラッパーを削除
    if (
      item.classList.contains("listil-narrow") &&
      item.tagName.toLowerCase() === "tr"
    ) {
      // (tr > td > *)なので最大2階層
      querySelectorAllWithDepth(item, ".listil-td-inner", 2).forEach(
        (tdInner) => {
          const parent = tdInner.parentNode;
          if (!parent) {
            return;
          }
          while (tdInner.firstChild) {
            parent.insertBefore(tdInner.firstChild, tdInner);
          }
          parent.removeChild(tdInner);
        }
      );
    }
    item.classList.remove("listil-grayout", "listil-hide", "listil-narrow");
    delete item.dataset.listilFiltered;
  }

  /**
   * 高さ制限を適用
   */
  private applyNarrow(item: HTMLElement) {
    if (item.classList.contains("listil-narrow")) {
      return;
    }
    addCssClass(item, "listil-narrow");
    // trの高さ制限
    if (item.tagName.toLowerCase() === "tr") {
      Array.from(item.children).forEach((trChild) => {
        if (trChild.tagName.toLowerCase() !== "td") {
          return;
        }
        if (trChild.classList.contains("listil-td-inner")) {
          return;
        }
        const tdInner = document.createElement("div");
        tdInner.className = "listil-td-inner";
        while (trChild.firstChild) {
          tdInner.appendChild(trChild.firstChild);
        }
        trChild.appendChild(tdInner);
      });
    }
  }

  /**
   * 指定された <tr> 要素が除外対象であるかを判定する
   *
   * 以下の条件に該当する場合、true を返す（＝除外）：
   * - <thead> または <tfoot> 内にある
   * - 子要素に <td> を1つも含まない
   * @param tr 対象の <tr> 要素
   * @returns boolean 除外すべき場合 true、そうでなければ false
   */
  private static shouldExcludeTableRow(tr: HTMLElement): boolean {
    if (
      tr.closest("thead") ||
      tr.closest("tfoot") ||
      querySelectorAllWithDepth(tr, "td", 1).length <= 0
    ) {
      return true;
    }
    return false;
  }

  /**
   * マーカーを適用
   */
  private applyMarkers(
    element: HTMLElement,
    setting: FilterSettingInterface,
    className: string = "listil-custom-mark"
  ): void {
    addCssClass(element, "listil-has-marker");
    const instance = this.createMarker(element, {
      crossNode: false,
      proven: false,
    });
    if (setting.regex) {
      instance.markRegExp(setting.regex, {
        className: className,
      });
    }
  }

  /**
   * マーカーを削除
   */
  private removeMarkers(element: HTMLElement): void {
    // listSettingId の有無に関わらず解除する（apply 側は id なしでも付けうる）
    const instance = this.createMarker(element, {
      crossNode: false,
      proven: false,
    });
    instance.unmark();
    element.classList.remove("listil-has-marker");

    // 特殊条件のマーカー用（ルート自身にも付くことがある: *@ [id] が tr 自身など）
    const markerClassTargets: Element[] = [
      element,
      ...Array.from(
        element.querySelectorAll(
          ".listil-criterion-matched, .listil-critorion-matched, [class*='listil-custom-mark']"
        )
      ),
    ];
    for (const el of markerClassTargets) {
      el.classList.remove(
        "listil-criterion-matched",
        "listil-critorion-matched",
        "listil-custom-mark",
        "listil-custom-mark-red",
        "listil-custom-mark-yellow",
        "listil-custom-mark-green",
        "listil-custom-mark-cyan",
        "listil-custom-mark-blue",
        "listil-custom-mark-purple"
      );
    }
  }

  /**
   * ハイライトを適用
   */
  private applyHighlight(element: HTMLElement): void {
    // 枠線を追加
    addCssClass(element, "listil-highlight-item");
  }

  /**
   * ハイライトを削除
   */
  private removeHighlight(element: HTMLElement): void {
    if (!element.classList.contains("listil-highlight-item")) {
      return;
    }
    element.classList.remove("listil-highlight-item");
  }
}

export { ListFilter as ApplyFilter };
