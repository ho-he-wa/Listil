/** `*~` ヒントピックの値側ホバー（toggle.css の ::highlight と対応） */
export const HINT_PREVIEW_HIGHLIGHT = "listil-criterion-hint-preview";
/** ラベル／列見出し側（値評価から外れる範囲） */
export const HINT_PREVIEW_LABEL_HIGHLIGHT =
  "listil-criterion-hint-preview-label";

function highlightRegistry(): HighlightRegistry | null {
  if (
    typeof CSS === "undefined" ||
    !("highlights" in CSS) ||
    typeof Highlight === "undefined"
  ) {
    return null;
  }
  return CSS.highlights;
}

function setHighlight(name: string, ranges: Range[]): void {
  const registry = highlightRegistry();
  if (!registry) {
    return;
  }
  if (ranges.length === 0) {
    registry.delete(name);
    return;
  }
  registry.set(name, new Highlight(...ranges));
}

/** 指定範囲を値色で塗る。空配列なら値色の登録を外す */
export function showHintPreview(ranges: Range[]): void {
  setHighlight(HINT_PREVIEW_HIGHLIGHT, ranges);
  highlightRegistry()?.delete(HINT_PREVIEW_LABEL_HIGHLIGHT);
}

/** ラベル色と値色を分けて塗る */
export function showHintPreviewParts(
  labelRanges: Range[],
  valueRanges: Range[]
): void {
  setHighlight(HINT_PREVIEW_LABEL_HIGHLIGHT, labelRanges);
  setHighlight(HINT_PREVIEW_HIGHLIGHT, valueRanges);
}

export function clearHintPreview(): void {
  const registry = highlightRegistry();
  registry?.delete(HINT_PREVIEW_HIGHLIGHT);
  registry?.delete(HINT_PREVIEW_LABEL_HIGHLIGHT);
}

/** テーブル列のセル（見出しを含む）それぞれの中身の範囲 */
export function cellRanges(cells: HTMLElement[]): Range[] {
  return cells.map((cell) => {
    const range = cell.ownerDocument.createRange();
    range.selectNodeContents(cell);
    return range;
  });
}

const LABEL_CHILD_SELECTOR = ".field-label, .key";
const VALUE_CHILD_SELECTOR = ".field-val, .val";

/**
 * ヒントプレビュー要素をラベル／値に分ける。
 * `dt`/`dd`、カードの `.field-label`/`.field-val`、`.key`/`.val` を認識。
 * 分けられない要素は値側に置く。
 */
export function partitionHintPreviewElements(elements: HTMLElement[]): {
  labels: HTMLElement[];
  values: HTMLElement[];
} {
  const labels: HTMLElement[] = [];
  const values: HTMLElement[] = [];
  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    if (tag === "dt") {
      labels.push(el);
      continue;
    }
    if (tag === "dd") {
      values.push(el);
      continue;
    }
    const labelChild = el.querySelector<HTMLElement>(LABEL_CHILD_SELECTOR);
    const valueChild = el.querySelector<HTMLElement>(VALUE_CHILD_SELECTOR);
    if (labelChild || valueChild) {
      if (labelChild) {
        labels.push(labelChild);
      }
      if (valueChild) {
        values.push(valueChild);
      }
      continue;
    }
    values.push(el);
  }
  return { labels, values };
}
