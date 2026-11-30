/**
 * 選択文字列を正規表現入力向けのリテラルにする。
 * useRegex ON のときだけスポイトがこれを使う。
 */
export function escapeAsRegexLiteral(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** ページ上の選択テキスト（前後空白除去）。空なら null */
export function readTrimmedSelection(
  getSelection: () => Selection | null = () => window.getSelection()
): string | null {
  const text = getSelection()?.toString().trim() ?? "";
  return text === "" ? null : text;
}
