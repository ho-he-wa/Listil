import { findAncestorWithId } from "@/Dom/findAncestorWithId";
import { PseudoType } from "../domain/PseudoType";

/**
 * リスト要素に id を付加する。既に id がある場合はスキップしつつ、
 * 同グループの採番カウンタは既存 ID を越えるよう進める（SPA 挿入時の衝突防止）。
 */
export function assignListIds(root: Element = document.body): void {
  const targets = root.querySelectorAll<HTMLElement>(
    `ul, ol, table, [data-pseudotype="${PseudoType.list}"]`
  );
  const groupCounters = new Map<string, number>();

  const bumpCounterFromExistingId = (
    groupPrefix: string,
    elementId: string
  ) => {
    const marker = `${groupPrefix}-list-`;
    if (!elementId.startsWith(marker)) {
      return;
    }
    const numStr = elementId.slice(marker.length);
    if (!/^\d+$/.test(numStr)) {
      return;
    }
    const n = Number(numStr);
    const current = groupCounters.get(groupPrefix) ?? 0;
    if (n + 1 > current) {
      groupCounters.set(groupPrefix, n + 1);
    }
  };

  targets.forEach((el) => {
    const ancestor = findAncestorWithId(el);
    const ancestorId = ancestor ? ancestor.id : undefined;
    el.setAttribute("data-listil-group", ancestorId ?? "");
    const groupPrefix = `listil-${ancestorId ?? ""}`;

    if (el.id) {
      bumpCounterFromExistingId(groupPrefix, el.id);
      return;
    }

    const count = groupCounters.get(groupPrefix) ?? 0;
    const newId = `${groupPrefix}-list-${count}`;
    groupCounters.set(groupPrefix, count + 1);
    el.id = newId;
  });
}
