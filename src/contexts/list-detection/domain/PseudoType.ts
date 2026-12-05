import { Logger } from "@/shared/infrastructure/logging/Logger";
import { getElementsByChildCount } from "@/Dom/getElementsByChildCount";
import { isComputedInvisible } from "@/Dom/isComputedInvisible";
import { isDisplayNone } from "@/Dom/isDisplayNone";
import { redrawOf } from "@/Dom/redrawOf";
import { HtmlElementSummary } from "./HtmlElementSummary";

export const PseudoType = {
  list: "list",
  listitem: "listitem",
} as const;

/**
 * 実質リストにlist/listitemの識別タグを付加
 *
 * @param root - 探索の起点となるルート要素（デフォルトは document.body）
 */
export function addPseudoType(root: Element = document.body): void {
  Logger.time(`[DEBUG][TIMER] addPseudoType`);
  // 子要素要素数で評価
  const comExclud = [
    "link",
    "script",
    "noscript",
    "template",
    // media
    "img",
    "audio",
    "video",
    "track",
    "source",
    // 埋め込み
    "object",
    "embed",
    "iframe",
    "canvas",
    "picture",
    "map",
    "area",
  ];
  const parExclude = [
    ...comExclud,
    "table",
    "ol",
    "ul",
    "tbody",
    "thead",
    "tfoot",
    // select, optgroup, datalistは配下に大量のoptionを持つので除外する
    "select",
    "optgroup",
    "datalist",
  ];
  const chiExclude = [
    ...comExclud,
    "tr",
    "td",
    "th",
    "li",
    "option",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "hr",
  ];
  const nonItemTags = new Set(["h1", "h2", "h3", "h4", "h5", "h6", "hr"]);
  // 候補の下限は同種判定の項目下限（10件）と揃える。項目は子要素の部分集合なので、これより小さくしても意味がない
  const elementsWithManyChildren = getElementsByChildCount(root, 10, {
    parExclude: parExclude,
    chiExclude: chiExclude,
    chiFilter: (el) => !isComputedInvisible(el),
  });
  elementsWithManyChildren.forEach((elementWithManyChildren) => {
    const visibleChildren = Array.from(elementWithManyChildren.children)
      .filter((el): el is HTMLElement => el instanceof HTMLElement)
      // サマリでは非表示を無視する。非表示要素が多いとその非表示要素のタグとクラスがリスト要素の条件となってしまうため
      .filter((el) => !isDisplayNone(el));
    const elementsSummary = new HtmlElementSummary(visibleChildren);
    const items = elementsSummary
      .maybeListItems()
      .filter((el) => !nonItemTags.has(el.tagName.toLowerCase()));
    // 同種の項目が一定数以上かつ過半数を占める場合だけ実質リストとみなす
    if (items.length < 10 || items.length / visibleChildren.length < 0.5) {
      return;
    }
    const itemSet = new Set(items);
    redrawOf(elementWithManyChildren)
      .edit((element) => {
        element.dataset.pseudotype = PseudoType.list;
        for (const child of visibleChildren) {
          if (itemSet.has(child)) {
            child.dataset.pseudotype = PseudoType.listitem;
          }
        }
      })
      .show();
  });
  // role="feed" の直下の記事（article / role="article"）を項目とする。深い階層の記事（コメント等）は対象外
  const feeds = Array.from(root.querySelectorAll<HTMLElement>('[role="feed"]'));
  for (const feed of feeds) {
    if (feed.dataset.pseudotype === PseudoType.list) {
      continue;
    }
    const visibleChildren = Array.from(feed.children)
      .filter((el): el is HTMLElement => el instanceof HTMLElement)
      .filter((el) => !isDisplayNone(el));
    const articles = visibleChildren.filter(
      (el) =>
        el.tagName.toLowerCase() === "article" ||
        el.getAttribute("role") === "article"
    );
    if (articles.length < 5 || articles.length / visibleChildren.length < 0.5) {
      continue;
    }
    redrawOf(feed)
      .edit((element) => {
        element.dataset.pseudotype = PseudoType.list;
        for (const article of articles) {
          article.dataset.pseudotype = PseudoType.listitem;
        }
      })
      .show();
  }

  // role="listitem" を持つ要素群で評価（div/p に限定せず、ネイティブの ul/ol/table 以外は対象にする）
  const nativeListTags = new Set(["ul", "ol", "table", "tbody", "thead", "tfoot"]);
  const nativeItemTags = new Set(["li", "tr"]);
  const candidateItems = Array.from(
    root.querySelectorAll<HTMLElement>('[role="listitem"]')
  );
  const groups = new Map<HTMLElement, HTMLElement[]>();
  for (const item of candidateItems) {
    if (item.dataset.pseudotype === PseudoType.listitem) {
      // 既に識別タグ付与済であればスキップ
      continue;
    }
    if (nativeItemTags.has(item.tagName.toLowerCase())) {
      continue;
    }
    const list = item.parentElement;
    if (!list || nativeListTags.has(list.tagName.toLowerCase())) {
      continue;
    }
    if (!groups.has(list)) {
      // リスト要素配列を初期化
      groups.set(list, []);
    }
    const listItems = groups.get(list)!;
    listItems.push(item);
  }
  for (const [list, items] of groups) {
    if (items.length < 5) {
      continue;
    }
    redrawOf(list)
      .edit((list) => {
        list.dataset.pseudotype = PseudoType.list;
        for (const item of items) {
          item.dataset.pseudotype = PseudoType.listitem;
        }
      })
      .show();
  }
  Logger.timeEnd(`[DEBUG][TIMER] addPseudoType`);
}
