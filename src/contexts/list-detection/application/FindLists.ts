import { ListFinder } from "./ListFinder";
import { addPseudoType } from "../domain/PseudoType";

/**
 * コンテンツの領域を検索する
 */
export function findContentContainers(): Element[] {
  const seen = new Set<Element>();
  const result: Element[] = [];
  const contentSelectors = ["main", '[id="main"]', '[id="content"]'];
  for (const sel of contentSelectors) {
    // NOTE : 処理が重たいので該当するものが1つ見つかれば他はスキップ
    if (result.length > 0) {
      break;
    }
    const el = document.querySelector(sel);
    if (el && !seen.has(el)) {
      seen.add(el);
      result.push(el);
    }
  }
  if (result.length === 0) {
    result.push(document.body);
  }
  return result;
}

/**
 * 擬似リスト付与のうえ、適格なリスト要素を返す。
 */
export function findLists(options?: {
  tagPseudoLists?: boolean;
}): HTMLElement[] {
  const contentContainers = findContentContainers();
  if (options?.tagPseudoLists) {
    contentContainers.forEach((container) => {
      addPseudoType(container);
    });
  }
  return new ListFinder(contentContainers).findLists();
}
