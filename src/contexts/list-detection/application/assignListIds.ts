import { findAncestorWithId } from "@/Dom/findAncestorWithId";
import { PseudoType } from "../domain/PseudoType";

/**
 * 採番用 mark 断片の正規化。空・記号のみは null（mark なし採番へ）。
 */
export function sanitizeListIdMark(raw: string): string | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || null;
}

/**
 * mark に使う印（優先順・最初の1つ）。
 * data-testid → aria-label → title →（table）caption。
 * aria-labelledby は使わない。
 */
export function resolveListIdMarkSource(el: HTMLElement): string | undefined {
  const testId =
    el.getAttribute("data-testid")?.trim() ||
    el.getAttribute("data-test-id")?.trim();
  if (testId) {
    return testId;
  }
  const aria = el.getAttribute("aria-label")?.trim();
  if (aria) {
    return aria;
  }
  const title = el.getAttribute("title")?.trim();
  if (title) {
    return title;
  }
  if (el.tagName.toLowerCase() === "table") {
    const caption = el.querySelector("caption")?.textContent?.trim();
    if (caption) {
      return caption;
    }
  }
  return undefined;
}

/** `listil-{ancestor}` または `listil-{ancestor}-{mark}` */
export function buildListIdGroupKey(
  ancestorId: string | undefined,
  mark: string | null
): string {
  const base = `listil-${ancestorId ?? ""}`;
  return mark ? `${base}-${mark}` : base;
}

/**
 * 生成済み Listil id（`…-list-N`）からグループキーと番号を取る。
 * ページ由来の任意 id には通常マッチしない。
 */
export function parseGeneratedListId(
  elementId: string
): { groupKey: string; index: number } | null {
  const match = /^(.*)-list-(\d+)$/.exec(elementId);
  if (!match) {
    return null;
  }
  return { groupKey: match[1], index: Number(match[2]) };
}

function allocateGeneratedId(
  groupKey: string,
  startIndex: number,
  doc: Document,
  counters: Map<string, number>
): string {
  let n = Math.max(startIndex, counters.get(groupKey) ?? 0);
  while (doc.getElementById(`${groupKey}-list-${n}`)) {
    n += 1;
  }
  counters.set(groupKey, n + 1);
  return `${groupKey}-list-${n}`;
}

/**
 * リスト要素に id を付加する。
 *
 * 1. 既存 id があれば維持（カウンタだけ生成済み id から進める）
 * 2. なければ `listil-{ancestor}-{mark?}-list-N`
 *    - mark: testid → aria-label → title → table caption（正規化後）
 *    - N は同一 groupKey 内の出現順
 */
export function assignListIds(root: Element = document.body): void {
  const targets = root.querySelectorAll<HTMLElement>(
    `ul, ol, table, [data-pseudotype="${PseudoType.list}"]`
  );
  const groupCounters = new Map<string, number>();
  const doc = root.ownerDocument ?? document;

  targets.forEach((el) => {
    const ancestor = findAncestorWithId(el);
    const ancestorId = ancestor ? ancestor.id : undefined;
    el.setAttribute("data-listil-group", ancestorId ?? "");

    if (el.id) {
      const parsed = parseGeneratedListId(el.id);
      if (parsed) {
        const current = groupCounters.get(parsed.groupKey) ?? 0;
        if (parsed.index + 1 > current) {
          groupCounters.set(parsed.groupKey, parsed.index + 1);
        }
      }
      return;
    }

    const rawMark = resolveListIdMarkSource(el);
    const mark = rawMark ? sanitizeListIdMark(rawMark) : null;
    const groupKey = buildListIdGroupKey(ancestorId, mark);
    el.id = allocateGeneratedId(groupKey, 0, doc, groupCounters);
  });
}
