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

/** 行見出し（scope="row"）以外の th を直下に持つか。列見出し行の判定に使う。 */
function hasColumnHeaderCell(row: Element): boolean {
  return getDirectCells(row, "TH").some(
    (th) => th.getAttribute("scope")?.toLowerCase() !== "row"
  );
}

/**
 * テーブルの見出し行を返す。優先順位は次のとおり。
 * 1. thead の tr のうち、列見出しの th を含む最初の行
 * 2. thead の tr のうち、td を含む最初の行（1 がない場合。td の見出し）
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
  const tdHeaderRow = theadRows.find(
    (row) => getDirectCells(row, "TD").length > 0
  );
  if (tdHeaderRow) {
    return tdHeaderRow;
  }
  const firstRow =
    table.querySelector<HTMLTableRowElement>(":scope > tr") ??
    table.querySelector<HTMLTableRowElement>(":scope > tbody > tr");
  return firstRow && hasColumnHeaderCell(firstRow) ? firstRow : null;
}

/**
 * 見出し行の見出しセルを返す。列見出しの th があればそれを使い、なければ thead 内の行の td を使う。
 */
export function getDirectHeaderCells(
  headerRow: HTMLTableRowElement
): HTMLTableCellElement[] {
  const columnThs = getDirectCells(headerRow, "TH").filter(
    (th) => th.getAttribute("scope")?.toLowerCase() !== "row"
  );
  if (columnThs.length > 0) {
    return columnThs;
  }
  const inThead = headerRow.parentElement?.tagName === "THEAD";
  return inThead ? getDirectCells(headerRow, "TD") : [];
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
  return getDirectHeaderCells(headerRow).findIndex((cell) =>
    predicate(cell.textContent ?? undefined)
  );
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
