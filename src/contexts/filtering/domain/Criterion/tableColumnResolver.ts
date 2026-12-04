/**
 * テーブル行（tr）の直下セルを扱うヘルパー。入れ子テーブルのセルは含めない。
 * 列位置は th / td を区別せず、直下セルの並び順で数える（行見出しの th があっても列がずれない）。
 */

/** 直下の th / td を並び順に返す。 */
export function getDirectCells(row: Element): HTMLTableCellElement[] {
  return Array.from(row.children).filter(
    (el): el is HTMLTableCellElement =>
      el.tagName === "TH" || el.tagName === "TD"
  );
}

/** 行見出し（scope="row"）以外の th を直下に持つか。列見出し行の判定に使う。 */
function hasColumnHeaderCell(row: Element): boolean {
  return Array.from(row.children).some(
    (el) =>
      el.tagName === "TH" && el.getAttribute("scope")?.toLowerCase() !== "row"
  );
}

/**
 * テーブルの見出し行を返す。優先順位は次のとおり。
 * 1. thead の tr のうち、列見出しの th を含む最初の行
 * 2. thead の tr のうち、セルを含む最初の行（1 がない場合。td の見出し）
 * 3. thead がない表の先頭 tr（列見出しの th を含む場合のみ）
 * いずれにも当てはまらなければ null。
 */
export function findTableHeaderRow(
  table: HTMLTableElement
): HTMLTableRowElement | null {
  const theadRows = Array.from(
    table.querySelectorAll<HTMLTableRowElement>(":scope > thead > tr")
  );
  const columnHeaderRow = theadRows.find(hasColumnHeaderCell);
  if (columnHeaderRow) {
    return columnHeaderRow;
  }
  const cellHeaderRow = theadRows.find((row) => getDirectCells(row).length > 0);
  if (cellHeaderRow) {
    return cellHeaderRow;
  }
  const firstRow =
    table.querySelector<HTMLTableRowElement>(":scope > tr") ??
    table.querySelector<HTMLTableRowElement>(":scope > tbody > tr");
  return firstRow && hasColumnHeaderCell(firstRow) ? firstRow : null;
}

/**
 * 指定された tr の属するテーブルで、predicate に一致する見出しセルの列インデックスを返す。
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
  return getDirectCells(headerRow).findIndex((cell) =>
    predicate(cell.textContent ?? undefined)
  );
}

/**
 * tr 直下の指定列インデックスのセルを返す。範囲外なら undefined。
 */
export function getDirectCellAt(
  tr: HTMLTableRowElement,
  colIndex: number
): HTMLTableCellElement | undefined {
  return getDirectCells(tr)[colIndex];
}
