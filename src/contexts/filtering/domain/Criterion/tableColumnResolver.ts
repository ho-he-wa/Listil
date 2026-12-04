/**
 * テーブル行（tr）から直下セル（th / td）を抽出し、入れ子テーブルのセルと混同せずに列位置を解決するヘルパー。
 */

export function getDirectCells(
  row: Element,
  tagName: "TH" | "TD"
): HTMLTableCellElement[] {
  return Array.from(row.children).filter(
    (el): el is HTMLTableCellElement => el.tagName === tagName
  );
}

/**
 * テーブルのヘッダー行を返す。直下 thead の先頭 tr を優先し、なければ直下 tr / tbody 先頭 tr を使う。
 */
export function findTableHeaderRow(
  table: HTMLTableElement
): HTMLTableRowElement | null {
  const thead = table.querySelector(":scope > thead");
  return (
    thead?.querySelector<HTMLTableRowElement>(":scope > tr") ??
    table.querySelector<HTMLTableRowElement>(":scope > tr") ??
    table.querySelector<HTMLTableRowElement>(":scope > tbody > tr")
  );
}

/**
 * 指定された tr の属するテーブルで、predicate に一致する th の列インデックスを返す。
 * 見つからない場合は負の値を返す。
 */
export function findMatchingColumnIndex(
  element: HTMLElement,
  predicate: (headerText: string | undefined) => boolean
): number {
  if (!(element instanceof HTMLTableRowElement)) {
    return -3;
  }
  const table = element.closest("table");
  if (!table) {
    return -2;
  }
  const headerRow = findTableHeaderRow(table);
  if (!headerRow) {
    return -4;
  }
  const thList = getDirectCells(headerRow, "TH");
  return thList.findIndex((th) => predicate(th.textContent ?? undefined));
}

/**
 * tr 直下の指定列インデックスの td を返す。範囲外なら undefined。
 */
export function getDirectTdAt(
  tr: HTMLTableRowElement,
  colIndex: number
): HTMLTableCellElement | undefined {
  return getDirectCells(tr, "TD")[colIndex];
}
