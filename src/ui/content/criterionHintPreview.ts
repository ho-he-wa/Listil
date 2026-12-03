/** `*~` ヒントピックのホバー範囲を示す CSS Custom Highlight 名（toggle.css の ::highlight と対応） */
export const HINT_PREVIEW_HIGHLIGHT = "listil-criterion-hint-preview";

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

/** 指定範囲を色付けする。空配列なら解除する */
export function showHintPreview(ranges: Range[]): void {
  const registry = highlightRegistry();
  if (!registry) {
    return;
  }
  if (ranges.length === 0) {
    registry.delete(HINT_PREVIEW_HIGHLIGHT);
    return;
  }
  registry.set(HINT_PREVIEW_HIGHLIGHT, new Highlight(...ranges));
}

export function clearHintPreview(): void {
  highlightRegistry()?.delete(HINT_PREVIEW_HIGHLIGHT);
}

/** テーブル列のセル（見出しを含む）それぞれの中身の範囲 */
export function cellRanges(cells: HTMLElement[]): Range[] {
  return cells.map((cell) => {
    const range = cell.ownerDocument.createRange();
    range.selectNodeContents(cell);
    return range;
  });
}
