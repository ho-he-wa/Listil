import { querySelectorAllWithDepth } from "@/Dom/querySelectorAllWithDepth";
import { PseudoType } from "../domain/PseudoType";

/**
 * ID・クラス名を単語に分ける（区切り `-` `_` 空白、キャメルケース、大文字小文字を無視）
 * 例: "main-nav" → ["main", "nav"], "sideMenuList" → ["side", "menu", "list"]
 */
function splitWords(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[\s\-_]+/)
    .map((word) => word.toLowerCase())
    .filter((word) => word.length > 0);
}

/**
 * リストの検索処理
 */
export class ListFinder {
  private excludeSelector = "nav, footer, header, #nav, #footer, #header";
  /**
   * ID・クラス名の単語にこれが含まれる祖先は対象外（menu だけの語は料理のメニュー等と区別できないため含めない）
   * pagination / pager はページ送り、navs は複数形のナビ（タブ・トピック一覧など）
   */
  private excludeWords = [
    "nav",
    "navs",
    "navbar",
    "navigation",
    "gnav",
    "pagination",
    "pager",
  ];
  /** role がこれの要素は対象外（ページの領域・ナビゲーション・操作部品。コンテンツのリストではない） */
  private excludeRoles = [
    "navigation",
    "menu",
    "menubar",
    "banner",
    "contentinfo",
    "tablist",
    "toolbar",
    "listbox",
    "radiogroup",
  ];
  private contentContainers: Element[];

  constructor(contentContainers: Element[]) {
    this.contentContainers = contentContainers;
  }

  public findLists(): HTMLElement[] {
    const lists: HTMLElement[] = [];

    this.contentContainers.forEach((container) => {
      const listElements = container.querySelectorAll<HTMLElement>(
        `ul, ol, table, [data-pseudotype="${PseudoType.list}"]`
      );

      listElements.forEach((list) => {
        if (!this.isEligibleList(list)) return;
        lists.push(list);
      });
    });

    return [...new Set(lists)];
  }

  /**
   * 処理対象のリストか
   */
  private isEligibleList(el: HTMLElement): boolean {
    const tag = el.tagName.toLowerCase();

    // 対象外の要素配下か
    if (el.closest(this.excludeSelector)) return false;
    if (this.hasExcludedAncestor(el)) return false;

    if (tag === "table") {
      // NOTE : tbodyを挟む場合があるので深さ2を指定
      // thead / tfoot の行はデータ行ではないので適格件数から除外する
      const dataRows = querySelectorAllWithDepth(el, "tr", 2).filter(
        (tr) => !tr.closest("thead") && !tr.closest("tfoot")
      );
      return dataRows.length >= 10;
    } else if (tag === "ul" || tag === "ol") {
      return querySelectorAllWithDepth(el, "li", 1).length >= 10;
    } else if (el.dataset.pseudotype === PseudoType.list) {
      return (
        querySelectorAllWithDepth(
          el,
          `[data-pseudotype="${PseudoType.listitem}"]`,
          1
        ).length >= 10
      );
    }

    return false;
  }

  /**
   * 対象外の祖先（ID・クラス名の単語、または role）の配下か
   * html / body は判定しない（ページ全体のクラスに nav が含まれるだけで全リストが対象外になるのを防ぐ）
   */
  private hasExcludedAncestor(el: Element): boolean {
    let current: Element | null = el;
    while (
      current &&
      current.tagName !== "BODY" &&
      current.tagName !== "HTML"
    ) {
      const names = [current.id, ...Array.from(current.classList)];
      const byName = names.some((name) =>
        splitWords(name).some((word) => this.excludeWords.includes(word))
      );
      const role = (current.getAttribute("role") ?? "").toLowerCase();

      if (byName || this.excludeRoles.includes(role)) return true;

      current = current.parentElement;
    }

    return false;
  }
}
